import { errorMessage } from "../../lib/errors"
import { fileToDataUrl } from "../../lib/file"
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openPath } from "@tauri-apps/plugin-opener";
import { reportJson, findingsCsv, hostsCsv, credsCsv } from "./data";
import { api } from "../../lib/api";
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useIntel } from "../../store/intel";
import { useActivity, activityMarkdown } from "../../store/activity";
import { useTimeline, timelineMarkdown } from "../../store/timeline";
import { useObjectives, objectivesMarkdown } from "../../store/objectives";
import { useCustody, custodyMarkdown } from "../../store/custody";
import { renderMarkdown } from "../../lib/markdown";
import { hostTable, hostDetails, nodeDetails, findingsTable, findingsDetail, credsAppendix, numberFigures, frontMatter, coverBlock } from "./assemble";
import { getReportPack, Section, ReportContext } from "./packs";
import { buildDefaultSections } from "./reportSections";
import { getMethodology } from "../../lib/methodologies";
import { formatDate } from "../../lib/format";
import { Cover, DEFAULT_COVER, ReportState } from "./reportState";
import { CoverForm } from "./CoverForm";
import { ReportToolbar, ExportFormat } from "./ReportToolbar";
import { ToastFn } from "../shell/Toast";
import { ChevronUp, ChevronDown } from "lucide-react";

const REPORT_TOKEN = /\{\{([a-z-]+)\}\}/g

export default function ReportBuilder({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const { current, settings, nameIndex, env } = useApp()
  const { nodes } = useCanvas()
  const { creds, findings } = useIntel()
  const { entries } = useActivity()
  const { events } = useTimeline()
  const { objectives } = useObjectives()
  const { items: evidence } = useCustody()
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
    ;(async () => {
      const built = await buildDefaultSections(current, ctx)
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
    const dataUrl = await fileToDataUrl(file)
    const name = await api.saveImage(current.meta.name, dataUrl)
    setCov({ logo: name })
  }

  const generatedBlocks: Record<string, () => string> = {
    hosts: () => hostTable(nodes),
    "host-details": () => hostDetails(nodeDetails(nodes, redact), t),
    findings: () => findingsTable(findings, nodes),
    "findings-detail": () => findingsDetail(findings, nodes),
    creds: () => credsAppendix(creds, nodes, redact),
    activity: () => activityMarkdown(entries),
    timeline: () => timelineMarkdown(events),
    objectives: () => objectivesMarkdown(objectives),
    custody: () => custodyMarkdown(evidence),
  }
  const expand = (body: string) =>
    body.replace(REPORT_TOKEN, (token, name: string) => generatedBlocks[name]?.() ?? token)

  const secBody = useMemo(
    () =>
      sections
        .filter((s) => s.on)
        .map((s) => `## ${s.title}\n\n${expand(s.body)}\n`)
        .join("\n"),
    [sections, nodes, creds, findings, entries, events, objectives, evidence, redact, t]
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

  const runExport = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
    } catch (e) {
      onToast(errorMessage(e), "error")
    }
    setBusy(false)
  }

  const exportReport = (format: ExportFormat) => {
    if (!current || !pack || !ctx) return
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const formats = format === "md" ? [] : [format]
      const res = await api.exportReport(current.meta.name, markdown, outDir, formats, base)
      const path = format === "md" ? res.markdown : res[format]
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportJson = () => {
    if (!current || !pack || !ctx) return
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const path = await api.exportData(outDir, `${base}.json`, reportJson(nodes, findings, creds, redact))
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportCsv = () => {
    if (!current || !pack || !ctx) return
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      await api.exportData(outDir, `${base}-findings.csv`, findingsCsv(findings, nodes))
      await api.exportData(outDir, `${base}-hosts.csv`, hostsCsv(nodes))
      await api.exportData(outDir, `${base}-credentials.csv`, credsCsv(creds, nodes, redact))
      onToast(t("report.dataWritten", { path: outDir }))
      void openPath(outDir)
    })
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
        <div className="main u-flex-1">
          <CoverForm cover={cover} onChange={setCov} onPickLogo={pickLogo} />
          <ReportToolbar
            outDir={outDir}
            setOutDir={setOutDir}
            redact={redact}
            setRedact={setRd}
            busy={busy}
            pandocReady={!!env?.pandoc}
            pickDefaultPath={settings?.vaultRoot}
            onExport={exportReport}
            onExportJson={exportJson}
            onExportCsv={exportCsv}
          />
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
