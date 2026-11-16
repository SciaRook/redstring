import { errorMessage } from "../../lib/errors"
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog"
import { openPath } from "@tauri-apps/plugin-opener";
import { reportJson, findingsCsv, hostsCsv, credsCsv } from "./data";
import { api } from "../../lib/api";
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useIntel } from "../../store/intel";
import { useActivity, activityMarkdown } from "../../store/activity";
import { renderMarkdown } from "../../lib/markdown";
import { hostTable, findingsTable, findingsDetail, credsAppendix, numberFigures, frontMatter, coverBlock } from "./assemble";
import { getReportPack, Section, ReportContext } from "./packs";
import { getMethodology } from "../../lib/methodologies";
import { formatDate } from "../../lib/format";
import { ChevronUp, ChevronDown, X } from "lucide-react";

interface Cover {
  on: boolean
  classification: string
  subtitle: string
  logo: string
}

const DEFAULT_COVER: Cover = { on: false, classification: "", subtitle: "", logo: "" }

interface ReportState {
  overrides: Record<string, string>
  on: Record<string, boolean>
  order: string[]
  cover?: Cover
  redact?: boolean
}

export default function ReportBuilder({ onToast }: { onToast: (m: string) => void }) {
  const { t } = useTranslation()
  const { current, settings, nameIndex, env } = useApp()
  const { nodes } = useCanvas()
  const { creds, findings } = useIntel()
  const { entries } = useActivity()
  const [defaults, setDefaults] = useState<Section[]>([])
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [onState, setOnState] = useState<Record<string, boolean>>({})
  const [order, setOrder] = useState<string[]>([])
  const [cover, setCover] = useState<Cover>(DEFAULT_COVER)
  const [redact, setRedact] = useState(false)
  const [active, setActive] = useState("")
  const [outDir, setOutDir] = useState("")
  const [busy, setBusy] = useState(false)
  const pack = useMemo(() => (current ? getReportPack(current.meta.kind) : null), [current?.meta.kind])
  const ctx = useMemo<ReportContext | null>(() => {
    if (!current || !settings) return null
    const eng = current.meta.engagement
    const id = getMethodology(current.meta.kind).id === "oscp"
      ? (eng?.profileId || settings.oscpId)
      : (eng?.client || current.meta.name)
    return { author: settings.author || settings.oscpId, id, date: formatDate(new Date()) }
  }, [current?.meta.name, current?.meta.kind, current?.meta.engagement?.profileId, current?.meta.engagement?.client, settings?.oscpId, settings?.author])

  useEffect(() => {
    if (!current || !settings || !pack || !ctx) return
    let cancelled = false
    setOutDir(`${storageBase(settings.vaultRoot, settings.dataDir)}/${current.dir}/report`)
    const caseName = current.meta.name
    const targets = current.notes.filter((n) => n.name !== "00-overview")
    ;(async () => {
      const targetSections = await Promise.all(
        targets.map(async (n) => {
          const body = await api.readNote(n.path)
          const stripped = body.replace(/^#\s+.*\n/, "")
          return { id: `t-${n.name}`, title: `Target: ${n.name}`, body: stripped, on: true } as Section
        })
      )
      const lead = pack.lead(ctx)
      const tail = pack.tail(ctx)
      const auto: Section[] = [
        { id: "auto-hosts", title: "Host Summary", on: true, body: "{{hosts}}" },
        { id: "auto-findings", title: "Findings Summary", on: true, body: "{{findings}}" },
        { id: "auto-findings-detail", title: "Findings Detail", on: false, body: "{{findings-detail}}" },
      ]
      const appendix: Section[] = [
        { id: "auto-creds", title: "Appendix: Credentials", on: true, body: "{{creds}}" },
        { id: "auto-activity", title: "Appendix: Activity Log", on: false, body: "{{activity}}" },
        { id: "cleanup", title: "House Cleaning", on: true, body: "All uploaded tools and artifacts were removed from the targets after testing." },
      ]
      const built = [...lead, ...auto, ...tail, ...targetSections, ...appendix]
      const saved = await api.readCaseDoc<ReportState | unknown[]>(caseName, "report.json")
      if (cancelled) return
      const state = saved && !Array.isArray(saved) ? (saved as ReportState) : null
      setDefaults(built)
      setOverrides(state?.overrides ?? {})
      setOnState(state?.on ?? {})
      setOrder(state?.order ?? [])
      setCover(state?.cover ?? DEFAULT_COVER)
      setRedact(state?.redact ?? false)
      setActive((prev) => (built.some((s) => s.id === prev) ? prev : built[0]?.id ?? ""))
    })()
    return () => {
      cancelled = true
    }
  }, [current?.meta.name, pack, ctx])

  const sections = useMemo<Section[]>(() => {
    const resolved = defaults.map((d) => ({
      ...d,
      body: overrides[d.id] ?? d.body,
      on: onState[d.id] ?? d.on,
    }))
    if (order.length === 0) return resolved
    const rank = (id: string) => {
      const i = order.indexOf(id)
      return i === -1 ? order.length : i
    }
    return resolved
      .map((s, i) => ({ s, i }))
      .sort((a, b) => rank(a.s.id) - rank(b.s.id) || a.i - b.i)
      .map((x) => x.s)
  }, [defaults, overrides, onState, order])

  const persist = (ov: Record<string, string>, on: Record<string, boolean>, ord: string[], cv: Cover = cover, rd: boolean = redact) => {
    if (!current) return
    const ids = new Set(defaults.map((d) => d.id))
    const keep = <T,>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).filter(([k]) => ids.has(k)))
    const doc: ReportState = { overrides: keep(ov), on: keep(on), order: ord.filter((id) => ids.has(id)), cover: cv, redact: rd }
    void api.writeCaseDoc(current.meta.name, "report.json", doc)
  }

  const editBody = (id: string, body: string) => {
    const next = { ...overrides, [id]: body }
    setOverrides(next)
    persist(next, onState, order)
  }

  const toggle = (id: string, on: boolean) => {
    const next = { ...onState, [id]: on }
    setOnState(next)
    persist(overrides, next, order)
  }

  const move = (i: number, dir: number) => {
    const j = i + dir
    if (j < 0 || j >= sections.length) return
    const ids = sections.map((s) => s.id)
    const a = ids[i]
    const b = ids[j]
    if (a === undefined || b === undefined) return
    ids[i] = b
    ids[j] = a
    setOrder(ids)
    persist(overrides, onState, ids)
  }

  const setCov = (patch: Partial<Cover>) => {
    const next = { ...cover, ...patch }
    setCover(next)
    persist(overrides, onState, order, next)
  }

  const setRd = (on: boolean) => {
    setRedact(on)
    persist(overrides, onState, order, cover, on)
  }

  const pickLogo = async (file: File) => {
    if (!current) return
    const dataUrl: string = await new Promise((res) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.readAsDataURL(file)
    })
    const name = await api.saveImage(current.meta.name, dataUrl)
    setCov({ logo: name })
  }

  const expand = (body: string) =>
    body
      .replace("{{hosts}}", hostTable(nodes))
      .replace("{{findings}}", findingsTable(findings, nodes))
      .replace("{{findings-detail}}", findingsDetail(findings, nodes))
      .replace("{{creds}}", credsAppendix(creds, redact))
      .replace("{{activity}}", activityMarkdown(entries))

  const secBody = useMemo(
    () =>
      sections
        .filter((s) => s.on)
        .map((s) => `## ${s.title}\n\n${expand(s.body)}\n`)
        .join("\n"),
    [sections, nodes, creds, findings, entries, redact]
  )

  const markdown = useMemo(() => {
    if (!current || !settings || !pack || !ctx) return ""
    const fm = frontMatter(pack.title(ctx), ctx.author, ctx.date, cover.on)
    const body = cover.on
      ? coverBlock({
          title: pack.title(ctx),
          subtitle: cover.subtitle,
          classification: cover.classification,
          author: ctx.author,
          date: ctx.date,
          logo: cover.logo,
        }) + "\n" + secBody
      : secBody
    return fm + numberFigures(body)
  }, [secBody, current, settings, pack, ctx, cover])

  const coverHtml = useMemo(() => {
    if (!cover.on || !current || !settings || !pack || !ctx) return ""
    const esc = (x: string) => x.replace(/[&<>]/g, (ch) => (ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : "&gt;"))
    const logoSrc = cover.logo
      ? convertFileSrc(resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), cover.logo) ?? "")
      : ""
    const meta = [ctx.author, ctx.date].filter(Boolean).join(" · ")
    return [
      `<div class="report-cover">`,
      cover.classification ? `<div class="rc-class">${esc(cover.classification)}</div>` : "",
      logoSrc ? `<img class="rc-logo" src="${logoSrc}" alt="" />` : "",
      `<h1 class="rc-title">${esc(pack.title(ctx))}</h1>`,
      cover.subtitle ? `<div class="rc-sub">${esc(cover.subtitle)}</div>` : "",
      meta ? `<div class="rc-meta">${esc(meta)}</div>` : "",
      `</div>`,
    ].join("")
  }, [cover, current, settings, pack, ctx, nameIndex])

  const preview = useMemo(() => {
    if (!settings || !current) return ""
    return (
      coverHtml +
      renderMarkdown(numberFigures(secBody), {
        vaultRoot: settings.vaultRoot,
        caseDir: current.dir,
        resolveImage: (n) => resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), n),
        resolveNote: (ta) => resolveNote(nameIndex, ta),
      })
    )
  }, [coverHtml, secBody, settings, current, nameIndex])

  const exportReport = async (format: "md" | "pdf" | "html" | "docx") => {
    if (!current || !settings || !pack || !ctx) return
    setBusy(true)
    try {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const formats = format === "md" ? [] : [format]
      const res = await api.exportReport(current.meta.name, markdown, outDir, formats, base)
      const path = format === "md" ? res.markdown : res[format]
      onToast(t("report.written", { path }))
      void openPath(outDir)
    } catch (e) {
      onToast(errorMessage(e))
    }
    setBusy(false)
  }

  const exportJson = async () => {
    if (!current || !pack || !ctx) return
    setBusy(true)
    try {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const path = await api.exportData(outDir, `${base}.json`, reportJson(nodes, findings, creds, redact))
      onToast(t("report.written", { path }))
      void openPath(outDir)
    } catch (e) {
      onToast(errorMessage(e))
    }
    setBusy(false)
  }

  const exportCsv = async () => {
    if (!current || !pack || !ctx) return
    setBusy(true)
    try {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      await api.exportData(outDir, `${base}-findings.csv`, findingsCsv(findings, nodes))
      await api.exportData(outDir, `${base}-hosts.csv`, hostsCsv(nodes))
      await api.exportData(outDir, `${base}-credentials.csv`, credsCsv(creds, redact))
      onToast(t("report.dataWritten", { path: outDir }))
      void openPath(outDir)
    } catch (e) {
      onToast(errorMessage(e))
    }
    setBusy(false)
  }

  if (!current) return <div className="panel">{t("report.openCase")}</div>

  const activeSection = sections.find((s) => s.id === active)

  return (
    <div className="report-view">
      <div className="report-cols">
        <div className="sec-list">
          {sections.map((s, i) => (
            <div key={s.id} className={`sec-item ${active === s.id ? "on" : ""}`} onClick={() => setActive(s.id)}>
              <input
                type="checkbox"
                checked={s.on}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => toggle(s.id, e.target.checked)}
              />
              <span className="sec-title">{s.title}</span>
              <button className="icon-btn sec-move" onClick={(e) => { e.stopPropagation(); move(i, -1) }}>
                <ChevronUp size={13} />
              </button>
              <button className="icon-btn sec-move" onClick={(e) => { e.stopPropagation(); move(i, 1) }}>
                <ChevronDown size={13} />
              </button>
            </div>
          ))}
        </div>
        <div className="main" style={{ flex: 1 }}>
          <details className="cover-bar">
            <summary className="cover-summary">
              <ChevronDown size={14} className="cover-chevron" />
              <span className="cover-label">{t("report.cover")}</span>
              <label className="cover-switch" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={cover.on} onChange={(e) => setCov({ on: e.target.checked })} />
                {cover.on ? t("common.on") : t("common.off")}
              </label>
            </summary>
            <div className="cover-form">
              <div className="field">
                <label>{t("report.classification")}</label>
                <input value={cover.classification} onChange={(e) => setCov({ classification: e.target.value })} />
              </div>
              <div className="field">
                <label>{t("report.subtitle")}</label>
                <input value={cover.subtitle} onChange={(e) => setCov({ subtitle: e.target.value })} />
              </div>
              <div className="field">
                <label>{t("report.logo")}</label>
                <div className="cover-logo-row">
                  <label className="cover-logo-btn">
                    {cover.logo ? t("report.logoChange") : t("report.logoAdd")}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) void pickLogo(f)
                        e.target.value = ""
                      }}
                    />
                  </label>
                  {cover.logo && (
                    <button className="icon-btn" title={t("common.clear")} onClick={() => setCov({ logo: "" })}>
                      <X size={13} />
                    </button>
                  )}
                </div>
                {cover.logo && <span className="cover-logo-name mono">{cover.logo}</span>}
              </div>
            </div>
          </details>
          <div className="toolbar">
            <input className="mono report-out" value={outDir} onChange={(e) => setOutDir(e.target.value)} />
            <button
              className="icon-btn"
              onClick={async () => {
                const d = await open({ directory: true, defaultPath: settings?.vaultRoot })
                if (typeof d === "string") setOutDir(d)
              }}
            >
              {t("report.pick")}
            </button>
            <label className="redact-toggle">
              <input type="checkbox" checked={redact} onChange={(e) => setRd(e.target.checked)} />
              {t("report.redact")}
            </label>
            <button disabled={busy} onClick={() => exportReport("md")}>
              {t("report.exportMd")}
            </button>
            <button
              disabled={busy || !env?.pandoc}
              title={env?.pandoc ? "" : t("report.pandocMissing")}
              onClick={() => exportReport("html")}
            >
              {t("report.exportHtml")}
            </button>
            <button
              disabled={busy || !env?.pandoc}
              title={env?.pandoc ? "" : t("report.pandocMissing")}
              onClick={() => exportReport("docx")}
            >
              {t("report.exportDocx")}
            </button>
            <button disabled={busy} onClick={exportJson}>
              {t("report.exportJson")}
            </button>
            <button disabled={busy} onClick={exportCsv}>
              {t("report.exportCsv")}
            </button>
            <button
              className="primary"
              disabled={busy || !env?.pandoc}
              title={env?.pandoc ? "" : t("report.pandocMissing")}
              onClick={() => exportReport("pdf")}
            >
              {t("report.exportPdf")}
            </button>
          </div>
          <div className="editor-wrap report-split">
            <div className="cm-host">
              {activeSection && (
                <textarea
                  className="mono report-editor"
                  value={activeSection.body}
                  onChange={(e) => editBody(active, e.target.value)}
                />
              )}
            </div>
            <div className="preview" dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
        </div>
      </div>
    </div>
  )
}
