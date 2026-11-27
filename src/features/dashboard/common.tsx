import { errorMessage } from "../../lib/errors"
import { ReactNode, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { open } from "@tauri-apps/plugin-dialog"
import { api } from "../../lib/api"
import { useApp } from "../../store/app"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { FINDINGS } from "../../lib/caseData/docs"
import { snapshotsQuery } from "./snapshots"
import { SEVERITIES, SEVERITY_COLOR } from "../intel/types"
import { severityCounts } from "./risk"
import { RestoreDialog } from "./RestoreDialog"
import { Archive, FolderOutput, History } from "lucide-react"

export function DashHead({ right }: { right?: ReactNode }) {
  const { t } = useTranslation()
  const { current } = useApp()
  const queryClient = useQueryClient()
  const snapshots = useQuery({ ...snapshotsQuery(current?.meta.name ?? ""), enabled: !!current })
  const snapCount = snapshots.data?.length ?? 0
  const [msg, setMsg] = useState("")
  const [showRestore, setShowRestore] = useState(false)

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(""), 4000)
  }

  const doSnapshot = async () => {
    if (!current) return
    const result = await api.snapshotCase(current.meta.name)
    if (result.status === "error") {
      flash(errorMessage(result.error))
      return
    }
    void queryClient.invalidateQueries({ queryKey: snapshotsQuery(current.meta.name).queryKey })
    flash(t("dashboard.snapshotSaved", { name: result.data.name }))
  }

  const doExport = async () => {
    if (!current) return
    const dest = await open({ directory: true })
    if (typeof dest !== "string") return
    const result = await api.exportCase(current.meta.name, dest)
    flash(result.status === "ok" ? t("dashboard.exported", { path: result.data }) : errorMessage(result.error))
  }

  if (!current) return null
  return (
    <div className="dash-head">
      <h2>{current.meta.name}</h2>
      <span className="pill">{current.meta.kind}</span>
      <span className="spacer" />
      {msg && <span className="pill ok">{msg}</span>}
      <button className="icon-btn" onClick={doSnapshot}>
        <Archive size={13} /> {t("dashboard.snapshot")}{snapCount > 0 ? `(${snapCount})` : ""}
      </button>
      {snapCount > 0 && (
        <button className="icon-btn" onClick={() => setShowRestore(true)}>
          <History size={13} /> {t("dashboard.restore")}
        </button>
      )}
      <button className="icon-btn" onClick={doExport}>
        <FolderOutput size={13} /> {t("dashboard.export")}
      </button>
      {right}
      {showRestore && <RestoreDialog caseName={current.meta.name} onClose={() => setShowRestore(false)} />}
    </div>
  )
}

export function ScoreCard({ value, max, unitKey, complete, pill }: {
  value: number
  max: number
  unitKey: string
  complete: boolean
  pill: ReactNode
}) {
  const { t } = useTranslation()
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="scorecard">
      <div className="scorecard-top">
        <span className="scorecard-value" style={{ color: complete ? "var(--ok)" : "var(--text)" }}>{value}</span>
        <span className="hint">{t(unitKey, { max, pct })}</span>
        <span className="spacer" />
        {pill}
      </div>
      <div className="progress">
        <div className="progress-fill" style={{ width: `${pct}%`, background: complete ? "var(--ok)" : "var(--accent)" }} />
      </div>
    </div>
  )
}

export function FindingsList() {
  const { t } = useTranslation()
  const findings = useCaseDoc(FINDINGS).data ?? []
  const counts = severityCounts(findings)
  return (
    <>
      <div className="section-label">{t("dashboard.findings", { n: findings.length })}</div>
      {findings.length === 0 && <div className="hint">{t("dashboard.findingsEmpty")}</div>}
      {findings.length > 0 && (
        <div className="risk">
          <div className="risk-bar">
            {SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
              <span key={s} className="risk-seg" style={{ flex: counts[s], background: SEVERITY_COLOR[s] }} title={`${s} ${counts[s]}`} />
            ))}
          </div>
          <div className="risk-legend">
            {SEVERITIES.map((s) => (
              <span key={s} className="risk-tick" style={{ opacity: counts[s] ? 1 : 0.4 }}>
                <span className="risk-dot" style={{ background: SEVERITY_COLOR[s] }} />
                {s} {counts[s]}
              </span>
            ))}
          </div>
        </div>
      )}
      {findings.map((f) => (
        <div key={f.id} className="finding-row">
          <span className="pill" style={{ flex: "none", color: `var(--sev-${f.severity})`, borderColor: `var(--sev-${f.severity})` }}>
            {f.severity}
          </span>
          <span className="u-flex-1">{f.title || t("dashboard.untitled")}</span>
          <span className="hint">{f.status}</span>
        </div>
      ))}
    </>
  )
}
