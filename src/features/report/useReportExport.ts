// This handles writing the report to disk in each format
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { openPath } from "@tauri-apps/plugin-opener"
import { api, type Credential, type Finding } from "../../lib/api"
import { errorMessage, unwrap } from "../../lib/errors"
import { reportJson, findingsCsv, hostsCsv, credsCsv } from "./data"
import type { ReportContext, ReportPack } from "./packs"
import type { ExportFormat } from "./ReportToolbar"
import type { ToastFn } from "../shell/Toast"
import type { CanvasNode } from "../canvas/nodeData"

interface ReportExportOptions {
  pack: ReportPack
  ctx: ReportContext
  caseName: string
  markdown: string
  outDir: string
  nodes: CanvasNode[]
  findings: Finding[]
  creds: Credential[]
  redact: boolean
  onToast: ToastFn
}

interface ReportExport {
  busy: boolean
  exportReport: (format: ExportFormat) => void
  exportJson: () => void
  exportCsv: () => void
}

export function useReportExport(opts: ReportExportOptions): ReportExport {
  const { pack, ctx, caseName, markdown, outDir, nodes, findings, creds, redact, onToast } = opts
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const base = pack.filename(ctx).replace(/\.[^.]+$/, "")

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
      const formats = format === "md" ? [] : [format]
      const res = unwrap(await api.exportReport(caseName, markdown, outDir, formats, base))
      const path = format === "md" ? res.markdown : res[format]
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportJson = () => {
    void runExport(async () => {
      const path = unwrap(await api.exportData(outDir, `${base}.json`, reportJson(nodes, findings, creds, redact)))
      onToast(t("report.written", { path }))
      void openPath(outDir)
    })
  }

  const exportCsv = () => {
    void runExport(async () => {
      unwrap(await api.exportData(outDir, `${base}-findings.csv`, findingsCsv(findings, nodes)))
      unwrap(await api.exportData(outDir, `${base}-hosts.csv`, hostsCsv(nodes)))
      unwrap(await api.exportData(outDir, `${base}-credentials.csv`, credsCsv(creds, nodes, redact)))
      onToast(t("report.dataWritten", { path: outDir }))
      void openPath(outDir)
    })
  }

  return { busy, exportReport, exportJson, exportCsv }
}
