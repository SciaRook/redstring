import type { ExamProgress, MachineProgress } from "../../lib/api"
import { changeCaseDoc, useCaseDoc } from "../../lib/caseData/caseDoc"
import { EXAM_PROGRESS } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import { getMethodology, OSCP_PRESET } from "../../lib/methodologies"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useTranslation } from "react-i18next"
import { STATUS_COLOR, isHostNode } from "../canvas/nodeData"
import { Flag, Camera, ShieldCheck } from "lucide-react"
import { DashHead, ScoreCard, FindingsList } from "./common"

function wholePoints(text: string): number {
  return Math.max(0, Math.trunc(Number(text)) || 0)
}

export default function Dashboard() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { nodes } = useCanvas()
  const query = useCaseDoc(EXAM_PROGRESS)
  const preset = getMethodology(current?.meta.kind ?? "oscp").points ?? OSCP_PRESET

  if (!current) return <div className="panel">{t("dashboard.openCase")}</div>
  if (query.status !== "success") return <LoadState error={query.error} />

  const progress = query.data
  const machines = nodes.filter(isHostNode)
  const machineOf = (from: ExamProgress, id: string): MachineProgress =>
    from.machines[id] ?? { points: preset.defaultPoints, local: false, proof: false, screenshot: false }
  const m = (id: string) => machineOf(progress, id)
  const setM = (id: string, patch: Partial<MachineProgress>) =>
    changeCaseDoc(EXAM_PROGRESS, (p) => ({ ...p, machines: { ...p.machines, [id]: { ...machineOf(p, id), ...patch } } }))
  const setTarget = (targetPoints: number) => changeCaseDoc(EXAM_PROGRESS, (p) => ({ ...p, targetPoints }))
  const setReportItem = (item: string, done: boolean) =>
    changeCaseDoc(EXAM_PROGRESS, (p) => ({ ...p, reportDone: { ...p.reportDone, [item]: done } }))

  const target = progress.targetPoints || preset.targetPoints
  const earned = machines.reduce((sum, n) => sum + (m(n.id).proof ? m(n.id).points : 0), 0)
  const localCount = machines.filter((n) => m(n.id).local).length
  const proofCount = machines.filter((n) => m(n.id).proof).length
  const shotMissing = machines.filter((n) => (m(n.id).local || m(n.id).proof) && !m(n.id).screenshot)
  const reportPct = Math.round((preset.reportItems.filter((i) => progress.reportDone[i]).length / preset.reportItems.length) * 100)

  return (
    <div className="panel scroll u-flex-1">
      <DashHead
        right={
          <>
            <label className="hint">{t("dashboard.target")}</label>
            <input
              type="number"
              style={{ width: "5rem" }}
              min={0}
              value={target}
              onChange={(e) => setTarget(wholePoints(e.target.value))}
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
                  <span className="ring" style={{ background: STATUS_COLOR[n.data.status], display: "inline-block" }} />{" "}
                  {t(`canvas.status.${n.data.status}`)}
                </td>
                <td>
                  <input type="number" style={{ width: "4.286rem" }} min={0} value={mm.points} onChange={(e) => setM(n.id, { points: wholePoints(e.target.value) })} />
                </td>
                {preset.columns.map((col) => (
                  <td key={col.key}>
                    <input type="checkbox" checked={!!mm[col.key]} onChange={(e) => setM(n.id, { [col.key]: e.target.checked } as Partial<MachineProgress>)} />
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
                checked={!!progress.reportDone[item]}
                onChange={(e) => setReportItem(item, e.target.checked)}
              />
              <span style={{ color: progress.reportDone[item] ? "var(--text-2)" : "var(--text)" }}>{item}</span>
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