import { useTranslation } from "react-i18next"
import { open } from "@tauri-apps/plugin-dialog"

export type ExportFormat = "md" | "pdf" | "html" | "docx"

interface ReportToolbarProps {
  outDir: string
  setOutDir: (dir: string) => void
  redact: boolean
  setRedact: (on: boolean) => void
  busy: boolean
  pandocReady: boolean
  pickDefaultPath?: string
  onExport: (format: ExportFormat) => void
  onExportJson: () => void
  onExportCsv: () => void
}

export function ReportToolbar({
  outDir,
  setOutDir,
  redact,
  setRedact,
  busy,
  pandocReady,
  pickDefaultPath,
  onExport,
  onExportJson,
  onExportCsv,
}: ReportToolbarProps) {
  const { t } = useTranslation()
  const pandocTitle = pandocReady ? "" : t("report.pandocMissing")
  return (
    <div className="toolbar">
      <input className="mono report-out" value={outDir} onChange={(e) => setOutDir(e.target.value)} />
      <button
        className="icon-btn"
        onClick={async () => {
          const d = await open({ directory: true, defaultPath: pickDefaultPath })
          if (typeof d === "string") setOutDir(d)
        }}
      >
        {t("report.pick")}
      </button>
      <label className="redact-toggle">
        <input type="checkbox" checked={redact} onChange={(e) => setRedact(e.target.checked)} />
        {t("report.redact")}
      </label>
      <button disabled={busy} onClick={() => onExport("md")}>
        {t("report.exportMd")}
      </button>
      <button disabled={busy || !pandocReady} title={pandocTitle} onClick={() => onExport("html")}>
        {t("report.exportHtml")}
      </button>
      <button disabled={busy || !pandocReady} title={pandocTitle} onClick={() => onExport("docx")}>
        {t("report.exportDocx")}
      </button>
      <button disabled={busy} onClick={onExportJson}>
        {t("report.exportJson")}
      </button>
      <button disabled={busy} onClick={onExportCsv}>
        {t("report.exportCsv")}
      </button>
      <button className="primary" disabled={busy || !pandocReady} title={pandocTitle} onClick={() => onExport("pdf")}>
        {t("report.exportPdf")}
      </button>
    </div>
  )
}
