import { changeCaseDoc, useCaseDoc } from "../../lib/caseData/caseDoc"
import { FINDINGS, HOST_PROGRESS } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useTranslation } from "react-i18next"
import { STATUS_COLOR, isHostNode } from "../canvas/nodeData"
import { Target } from "lucide-react"
import { DashHead, ScoreCard, FindingsList } from "./common"

export default function GenericDashboard() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { nodes } = useCanvas()
  const findings = useCaseDoc(FINDINGS).data ?? []
  const query = useCaseDoc(HOST_PROGRESS)

  if (!current) return <div className="panel">{t("dashboard.openCase")}</div>
  if (query.status !== "success") return <LoadState error={query.error} />

  const { hostsDone } = query.data
  const hosts = nodes.filter(isHostNode)
  const doneCount = hosts.filter((n) => hostsDone[n.id]).length
  const setDone = (id: string, done: boolean) =>
    changeCaseDoc(HOST_PROGRESS, (p) => ({ hostsDone: { ...p.hostsDone, [id]: done } }))

  return (
    <div className="panel scroll u-flex-1">
      <DashHead />

      <ScoreCard
        value={doneCount}
        max={hosts.length}
        unitKey="dashboard.hosts.of"
        complete={hosts.length > 0 && doneCount === hosts.length}
        pill={<span className="pill"><Target size={11} /> {t("dashboard.hosts.findings", { n: findings.length })}</span>}
      />

      <div className="section-label">{t("dashboard.hosts.title")}</div>
      {hosts.length === 0 && <div className="hint">{t("dashboard.hostsEmpty")}</div>}
      <table className="data-table">
        <thead>
          <tr>
            {[t("dashboard.col.host"), t("dashboard.col.status"), t("dashboard.col.done")].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hosts.map((n) => (
            <tr key={n.id}>
              <td>{n.data.label} <span className="mono hint">{n.data.ip}</span></td>
              <td>
                <span className="ring" style={{ background: STATUS_COLOR[n.data.status], display: "inline-block" }} />{" "}
                {t(`canvas.status.${n.data.status}`)}
              </td>
              <td>
                <input type="checkbox" checked={!!hostsDone[n.id]} onChange={(e) => setDone(n.id, e.target.checked)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: "var(--sp-5)" }}>
        <FindingsList />
      </div>
    </div>
  )
}