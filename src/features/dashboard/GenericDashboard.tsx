import { useEffect, useState } from "react"
import { api, type HostProgress } from "../../lib/api"
import { errorMessage } from "../../lib/errors"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useIntel } from "../../store/intel"
import { useTranslation } from "react-i18next"
import { STATUS_COLOR, isHostNode } from "../canvas/nodeData"
import { Target } from "lucide-react"
import { DashHead, ScoreCard, FindingsList } from "./common"

const EMPTY_PROGRESS: HostProgress = { hostsDone: {} }

export default function GenericDashboard() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { nodes } = useCanvas()
  const { findings } = useIntel()
  const [obj, setObj] = useState<HostProgress>(EMPTY_PROGRESS)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!current) return
    setLoaded(false)
    setLoadError(null)
    api
      .readHostProgress(current.meta.name)
      .then((progress) => {
        setObj(progress)
        setLoaded(true)
      })
      .catch((error: unknown) => setLoadError(errorMessage(error)))
  }, [current?.meta.name])

  // Saving before the read succeeds would replace what's on disk
  const save = (next: HostProgress) => {
    if (!current || !loaded) return
    setObj(next)
    void api.writeHostProgress(current.meta.name, next)
  }

  if (!current) return <div className="panel">{t("dashboard.openCase")}</div>

  const hosts = nodes.filter(isHostNode)
  const doneCount = hosts.filter((n) => obj.hostsDone[n.id]).length
  const setDone = (id: string, v: boolean) => save({ hostsDone: { ...obj.hostsDone, [id]: v } })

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

      {!loaded && <div className="hint">{loadError ?? t("common.loading")}</div>}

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