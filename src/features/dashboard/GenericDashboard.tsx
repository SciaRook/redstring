import { useEffect, useState } from "react"
import { api } from "../../lib/api"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useIntel } from "../../store/intel"
import { useTranslation } from "react-i18next"
import { STATUS_COLOR, Status } from "../canvas/types"
import { Target } from "lucide-react"
import { DashHead, ScoreCard, FindingsList } from "./common"

interface GenericObjectives {
  hostsDone: Record<string, boolean>
}

const DEFAULT: GenericObjectives = { hostsDone: {} }

export default function GenericDashboard() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { nodes } = useCanvas()
  const { findings } = useIntel()
  const [obj, setObj] = useState<GenericObjectives>(DEFAULT)

  useEffect(() => {
    if (!current) return
    api.readCaseDoc<GenericObjectives | []>(current.meta.name, "objectives.json").then((d) => {
      setObj(Array.isArray(d) ? DEFAULT : { hostsDone: d.hostsDone ?? {} })
    })
  }, [current?.meta.name])

  const save = (next: GenericObjectives) => {
    setObj(next)
    if (current) void api.writeCaseDoc(current.meta.name, "objectives.json", next)
  }

  if (!current) return <div className="panel">{t("dashboard.openCase")}</div>

  const hosts = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type))
  const doneCount = hosts.filter((n) => obj.hostsDone[n.id]).length
  const setDone = (id: string, v: boolean) => save({ hostsDone: { ...obj.hostsDone, [id]: v } })

  return (
    <div className="panel scroll" style={{ flex: 1 }}>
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
                <span className="ring" style={{ background: STATUS_COLOR[(n.data.status as Status) ?? "unscanned"], display: "inline-block" }} />{" "}
                {n.data.status ?? "unscanned"}
              </td>
              <td>
                <input type="checkbox" checked={!!obj.hostsDone[n.id]} onChange={(e) => setDone(n.id, e.target.checked)} />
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