import { errorMessage, unwrap } from "../../lib/errors"
import { fileToDataUrl } from "../../lib/file"
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { skipToken, useQuery } from "@tanstack/react-query";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openPath } from "@tauri-apps/plugin-opener";
import { reportJson, findingsCsv, hostsCsv, credsCsv } from "./data";
import { api, type CaseData, type Cover, type ReportState, type Settings } from "../../lib/api";
import { caseKey } from "../../lib/caseData/client";
import { changeCaseDoc, useCaseDoc } from "../../lib/caseData/caseDoc";
import { ACTIVITY, CREDENTIALS, CUSTODY, FINDINGS, OBJECTIVES, REPORT_STATE, TIMELINE } from "../../lib/caseData/docs";
import { LoadState } from "../../lib/LoadState";
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { activityMarkdown } from "../../store/activity";
import { timelineMarkdown } from "../../store/timeline";
import { objectivesMarkdown } from "../../store/objectives";
import { custodyMarkdown } from "../../store/custody";
import { renderMarkdown } from "../../lib/markdown";
import { hostTable, hostDetails, nodeDetails, findingsTable, findingsDetail, credsAppendix, numberFigures, frontMatter, coverBlock } from "./assemble";
import { getReportPack, Section, ReportContext, ReportPack } from "./packs";
import { buildDefaultSections } from "./reportSections";
import { getMethodology } from "../../lib/methodologies";
import { formatDate } from "../../lib/format";
import { CoverForm } from "./CoverForm";
import { ReportToolbar, ExportFormat } from "./ReportToolbar";
import { ToastFn } from "../shell/Toast";
import { ChevronUp, ChevronDown } from "lucide-react";

const REPORT_TOKEN = /\{\{([a-z-]+)\}\}/g

function reportContext(current: CaseData, settings: Settings): ReportContext {
  const eng = current.meta.engagement
  const id = getMethodology(current.meta.kind).id === "oscp"
    ? (eng?.profileId || settings.oscpId)
    : (eng?.client || current.meta.name)
  return { author: settings.author || settings.oscpId, id, date: formatDate(new Date()) }
}

// Drops edits to sections the case no longer has, such as a deleted target note
function withoutStaleSections(state: ReportState, ids: Set<string>): ReportState {
  const keep = <T,>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).filter(([k]) => ids.has(k)))
  return { ...state, overrides: keep(state.overrides), on: keep(state.on), order: state.order.filter((id) => ids.has(id)) }
}

export default function ReportBuilder({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const { current, settings } = useApp()
  const report = useCaseDoc(REPORT_STATE)
  const ctx = current && settings ? reportContext(current, settings) : null
  // Target sections come from notes, which can change between visits
  const defaults = useQuery({
    queryKey: [...caseKey(current?.meta.name ?? ""), "reportSections", ctx],
    queryFn: current && ctx ? () => buildDefaultSections(current, ctx) : skipToken,
    staleTime: 0,
  })

  if (!current || !settings || !ctx) return <div className="panel">{t("report.openCase")}</div>
  if (report.status !== "success") return <LoadState error={report.error} />
  if (defaults.status !== "success") return <LoadState error={defaults.error} />
  return (
    <ReportEditor
      current={current}
      settings={settings}
      pack={getReportPack(current.meta.kind)}
      ctx={ctx}
      report={report.data}
      defaults={defaults.data}
      onToast={onToast}
    />
  )
}

interface ReportEditorProps {
  current: CaseData
  settings: Settings
  pack: ReportPack
  ctx: ReportContext
  report: ReportState
  defaults: Section[]
  onToast: ToastFn
}

function ReportEditor({ current, settings, pack, ctx, report, defaults, onToast }: ReportEditorProps) {
  const { t } = useTranslation()
  const { nameIndex, env } = useApp()
  const { nodes } = useCanvas()
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const findings = useCaseDoc(FINDINGS).data ?? []
  const entries = useCaseDoc(ACTIVITY).data ?? []
  const events = useCaseDoc(TIMELINE).data ?? []
  const objectives = useCaseDoc(OBJECTIVES).data ?? []
  const evidence = useCaseDoc(CUSTODY).data ?? []
  const [chosenSection, setActive] = useState("")
  const [chosenOutDir, setOutDir] = useState("")
  const [busy, setBusy] = useState(false)
  const { overrides, on: onState, order, cover, redact } = report
  const outDir = chosenOutDir || `${storageBase(settings.vaultRoot, settings.dataDir)}/${current.dir}/report`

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
  const active = sections.some((s) => s.id === chosenSection) ? chosenSection : sections[0]?.id ?? ""

  const changeReport = (change: (state: ReportState) => ReportState) => {
    const ids = new Set(defaults.map((d) => d.id))
    changeCaseDoc(REPORT_STATE, (state) => withoutStaleSections(change(state), ids))
  }

  const editBody = (id: string, body: string) =>
    changeReport((state) => ({ ...state, overrides: { ...state.overrides, [id]: body } }))

  const toggle = (id: string, on: boolean) => changeReport((state) => ({ ...state, on: { ...state.on, [id]: on } }))

  const move = (i: number, dir: number) => {
    const j = i + dir
    if (j < 0 || j >= sections.length) return
    const ids = sections.map((s) => s.id)
    const a = ids[i]
    const b = ids[j]
    if (a === undefined || b === undefined) return
    ids[i] = b
    ids[j] = a
    changeReport((state) => ({ ...state, order: ids }))
  }

  const setCov = (patch: Partial<Cover>) => changeReport((state) => ({ ...state, cover: { ...state.cover, ...patch } }))

  const setRd = (on: boolean) => changeReport((state) => ({ ...state, redact: on }))

  const pickLogo = async (file: File) => {
    const dataUrl = await fileToDataUrl(file)
    const saved = await api.saveImage(current.meta.name, dataUrl)
    if (saved.status === "error") {
      onToast(errorMessage(saved.error), "error")
      return
    }
    setCov({ logo: saved.data })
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
    if (!cover.on) return ""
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
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const formats = format === "md" ? [] : [format]
      const res = unwrap(await api.exportReport(current.meta.name, markdown, outDir, formats, base))
      const path = format === "md" ? res.markdown : res[format]
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportJson = () => {
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      const path = unwrap(await api.exportData(outDir, `${base}.json`, reportJson(nodes, findings, creds, redact)))
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportCsv = () => {
    void runExport(async () => {
      const base = pack.filename(ctx).replace(/\.[^.]+$/, "")
      unwrap(await api.exportData(outDir, `${base}-findings.csv`, findingsCsv(findings, nodes)))
      unwrap(await api.exportData(outDir, `${base}-hosts.csv`, hostsCsv(nodes)))
      unwrap(await api.exportData(outDir, `${base}-credentials.csv`, credsCsv(creds, nodes, redact)))
      onToast(t("report.dataWritten", { path: outDir }))
      void openPath(outDir)
    })
  }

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
