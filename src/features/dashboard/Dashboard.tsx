import { useEffect, useState } from "react"
import { api } from "../../lib/api"
import { getMethodology, OSCP_PRESET } from "../../lib/methodologies"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useTranslation } from "react-i18next"
import { STATUS_COLOR } from "../canvas/types"
import { Flag, Camera, ShieldCheck } from "lucide-react"
import { DashHead, ScoreCard, FindingsList } from "./common"

interface MachineObj {
  points: number
  local: boolean
  proof: boolean
  screenshot: boolean
}

interface Objectives {
  targetPoints: number
  machines: Record<string, MachineObj>
  reportDone: Record<string, boolean>
}

const DEFAULT: Objectives = { targetPoints: 70, machines: {}, reportDone: {} }

export default function Dashboard() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { nodes } = useCanvas()
  const [obj, setObj] = useState<Objectives>(DEFAULT)
  const [loaded, setLoaded] = useState(false)
  const preset = getMethodology(current?.meta.kind ?? "oscp").points ?? OSCP_PRESET

  useEffect(() => {
    if (!current) return
    setLoaded(false)
    api.readCaseDoc<Objectives | []>(current.meta.name, "objectives.json").then((d) => {
      const data = Array.isArray(d) ? { ...DEFAULT, targetPoints: preset.targetPoints } : { ...DEFAULT, ...d }
      setObj(data)
      setLoaded(true)
    })
  }, [current?.meta.name])

  const save = (next: Objectives) => {
    setObj(next)
    if (current) void api.writeCaseDoc(current.meta.name, "objectives.json", next)
  }

  if (!current) return <div className="panel">{t("dashboard.openCase")}</div>

  const machines = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type))
  const m = (id: string): MachineObj => obj.machines[id] ?? { points: preset.defaultPoints, local: false, proof: false, screenshot: false }
  const setM = (id: string, patch: Partial<MachineObj>) =>
    save({ ...obj, machines: { ...obj.machines, [id]: { ...m(id), ...patch } } })

  const target = obj.targetPoints || preset.targetPoints
  const earned = machines.reduce((sum, n) => sum + (m(n.id).proof ? m(n.id).points : 0), 0)
  const localCount = machines.filter((n) => m(n.id).local).length
  const proofCount = machines.filter((n) => m(n.id).proof).length
  const shotMissing = machines.filter((n) => (m(n.id).local || m(n.id).proof) && !m(n.id).screenshot)
  const reportPct = Math.round((preset.reportItems.filter((i) => obj.reportDone[i]).length / preset.reportItems.length) * 100)

  return (
    <div className="panel scroll" style={{ flex: 1 }}>
      <DashHead
        right={
          <>
            <label className="hint">{t("dashboard.target")}</label>
            <input
              type="number"
              style={{ width: "5rem" }}
              value={obj.targetPoints}
              onChange={(e) => save({ ...obj, targetPoints: Number(e.target.value) || 0 })}
            />
          </>
        }
      />

      <ScoreCard
        value={earned}
        max={target}
        unitKey="dashboard.points.of"
        complete={earned >= target}
        pill={<span className="pill"><Flag size={11} /> {t("dashboard.points.proofLocal", { proof: proofCount, local: localCount })}</span>}
      />

      {preset.passNote && <div className="hint dash-note">{preset.passNote}</div>}

      {!loaded && <div className="hint">{t("common.loading")}</div>}

      <div className="section-label">{t("dashboard.machines")}</div>
      {machines.length === 0 && <div className="hint">{t("dashboard.hostsEmpty")}</div>}
      <table className="data-table">
        <thead>
          <tr>
            {[t("dashboard.col.host"), t("dashboard.col.status"), t("dashboard.col.points"), ...preset.columns.map((c) => c.label)].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {machines.map((n) => {
            const mm = m(n.id)
            return (
              <tr key={n.id}>
                <td>{n.data.label} <span className="mono hint">{n.data.ip}</span></td>
                <td>
                  <span className="ring" style={{ background: STATUS_COLOR[n.data.status ?? "unscanned"], display: "inline-block" }} />{" "}
                  {n.data.status ?? "unscanned"}
                </td>
                <td>
                  <input type="number" style={{ width: "4.286rem" }} value={mm.points} onChange={(e) => setM(n.id, { points: Number(e.target.value) || 0 })} />
                </td>
                {preset.columns.map((col) => (
                  <td key={col.key}>
                    <input type="checkbox" checked={!!mm[col.key]} onChange={(e) => setM(n.id, { [col.key]: e.target.checked } as Partial<MachineObj>)} />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>

      {shotMissing.length > 0 && (
        <div className="pill warn" style={{ display: "block", marginTop: "var(--sp-2)" }}>
          <Camera size={11} /> {preset.screenshotWarning} {shotMissing.map((n) => n.data.label).join(", ")}
        </div>
      )}

      <div className="dash-cols">
        <div>
          <div className="section-label"><ShieldCheck size={12} /> {t("dashboard.reportCompleteness", { pct: reportPct })}</div>
          {preset.reportItems.map((item) => (
            <label key={item} className="check-row">
              <input
                type="checkbox"
                checked={!!obj.reportDone[item]}
                onChange={(e) => save({ ...obj, reportDone: { ...obj.reportDone, [item]: e.target.checked } })}
              />
              <span style={{ color: obj.reportDone[item] ? "var(--text-2)" : "var(--text)" }}>{item}</span>
            </label>
          ))}
        </div>
        <div>
          <FindingsList />
        </div>
      </div>
    </div>
  )
}