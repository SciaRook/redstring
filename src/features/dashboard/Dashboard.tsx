import { useEffect, useState } from "react"
import { api } from "../../lib/api"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useIntel } from "../../store/intel"
import { STATUS_COLOR, Status } from "../canvas/types"
import { open } from "@tauri-apps/plugin-dialog"
import { Flag, Camera, ShieldCheck, Archive, FolderOutput } from "lucide-react"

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

const REPORT_ITEMS = [
  "Introduction and objective filled in",
  "High-level summary of compromised hosts",
  "Enumeration documented for every target",
  "Every exploit step has a screenshot",
  "local.txt and proof.txt screenshots include ip a or ipconfig",
  "Steps are reproducible by a third party",
  "Privilege escalation documented per host",
  "No template or placeholder sections left",
]

const DEFAULT: Objectives = { targetPoints: 70, machines: {}, reportDone: {} }

export default function Dashboard() {
  const { current } = useApp()
  const { nodes } = useCanvas()
  const { findings } = useIntel()
  const [obj, setObj] = useState<Objectives>(DEFAULT)
  const [loaded, setLoaded] = useState(false)
  const [snapCount, setSnapCount] = useState(0)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    if (current) api.listSnapshots(current.meta.name).then((s) => setSnapCount(s.length))
  }, [current?.meta.name])

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(""), 4000)
  }

  const doSnapshot = async () => {
    if (!current) return
    try {
      const s = await api.snapshotCase(current.meta.name)
      setSnapCount((c) => c + 1)
      flash(`Snapshot saved: ${s.name}`)
    } catch (e) {
      flash(String(e))
    }
  }

  const doExport = async () => {
    if (!current) return
    const dest = await open({ directory: true })
    if (typeof dest !== "string") return
    try {
      const path = await api.exportCase(current.meta.name, dest)
      flash(`Exported to ${path}`)
    } catch (e) {
      flash(String(e))
    }
  }

  useEffect(() => {
    if (!current) return
    setLoaded(false)
    api.readCaseDoc<Objectives | []>(current.meta.name, "objectives.json").then((d) => {
      const data = Array.isArray(d) ? DEFAULT : { ...DEFAULT, ...d }
      setObj(data)
      setLoaded(true)
    })
  }, [current?.meta.name])

  const save = (next: Objectives) => {
    setObj(next)
    if (current) void api.writeCaseDoc(current.meta.name, "objectives.json", next)
  }

  const machines = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type))
  const m = (id: string): MachineObj => obj.machines[id] ?? { points: 20, local: false, proof: false, screenshot: false }
  const setM = (id: string, patch: Partial<MachineObj>) =>
    save({ ...obj, machines: { ...obj.machines, [id]: { ...m(id), ...patch } } })

  const earned = machines.reduce((sum, n) => sum + (m(n.id).proof ? m(n.id).points : 0), 0)
  const pct = Math.min(100, Math.round((earned / (obj.targetPoints || 70)) * 100))
  const localCount = machines.filter((n) => m(n.id).local).length
  const proofCount = machines.filter((n) => m(n.id).proof).length
  const shotMissing = machines.filter((n) => (m(n.id).local || m(n.id).proof) && !m(n.id).screenshot)
  const reportPct = Math.round((REPORT_ITEMS.filter((i) => obj.reportDone[i]).length / REPORT_ITEMS.length) * 100)

  if (!current) return <div className="panel">Open a case.</div>

  return (
    <div className="panel scroll" style={{ flex: 1 }}>
      <div className="row" style={{ alignItems: "center", gap: "1.143rem" }}>
        <h2 style={{ margin: 0, flex: "none" }}>{current.meta.name}</h2>
        <span className="pill">{current.meta.kind}</span>
        <span className="spacer" />
        {msg && <span className="pill ok">{msg}</span>}
        <button className="icon-btn" style={{ flex: "none" }} onClick={doSnapshot}>
          <Archive size={13} /> Snapshot{snapCount > 0 ? ` (${snapCount})` : ""}
        </button>
        <button className="icon-btn" style={{ flex: "none" }} onClick={doExport}>
          <FolderOutput size={13} /> Export
        </button>
        <label className="hint">Target</label>
        <input
          type="number"
          style={{ width: "5rem" }}
          value={obj.targetPoints}
          onChange={(e) => save({ ...obj, targetPoints: Number(e.target.value) || 0 })}
        />
      </div>

      <div style={{ margin: "1.143rem 0", background: "var(--bg-1)", border: "1px solid var(--line)", borderRadius: "0.714rem", padding: "1.143rem" }}>
        <div className="row" style={{ alignItems: "baseline" }}>
          <span style={{ fontSize: "2.429rem", fontWeight: 700, color: earned >= obj.targetPoints ? "var(--ok)" : "var(--text)" }}>
            {earned}
          </span>
          <span className="hint">of {obj.targetPoints} points · {pct}%</span>
          <span className="spacer" />
          <span className="pill">
            <Flag size={11} /> {proofCount} proof · {localCount} local
          </span>
        </div>
        <div style={{ height: "0.714rem", background: "var(--bg-3)", borderRadius: "0.429rem", marginTop: "0.714rem", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: earned >= obj.targetPoints ? "var(--ok)" : "var(--accent)" }} />
        </div>
      </div>

      {!loaded && <div className="hint">Loading...</div>}

      <div className="sidebar-section" style={{ padding: "0.286rem 0" }}>Machines</div>
      {machines.length === 0 && <div className="hint">Add host nodes on the canvas or import a scan to populate this.</div>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {["Host", "Status", "Points", "local.txt", "proof.txt", "Proof screenshot"].map((h) => (
              <th key={h} style={{ textAlign: "left", fontSize: "0.786rem", color: "var(--text-dim)", padding: "0.429rem 0.571rem" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {machines.map((n) => {
            const mm = m(n.id)
            return (
              <tr key={n.id} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  {n.data.label} <span className="mono hint">{n.data.ip}</span>
                </td>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  <span className="ring" style={{ background: STATUS_COLOR[(n.data.status as Status) ?? "unscanned"], display: "inline-block" }} />{" "}
                  {n.data.status ?? "unscanned"}
                </td>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  <input type="number" style={{ width: "4.286rem" }} value={mm.points} onChange={(e) => setM(n.id, { points: Number(e.target.value) || 0 })} />
                </td>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  <input type="checkbox" checked={mm.local} onChange={(e) => setM(n.id, { local: e.target.checked })} />
                </td>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  <input type="checkbox" checked={mm.proof} onChange={(e) => setM(n.id, { proof: e.target.checked })} />
                </td>
                <td style={{ padding: "0.429rem 0.571rem" }}>
                  <input type="checkbox" checked={mm.screenshot} onChange={(e) => setM(n.id, { screenshot: e.target.checked })} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {shotMissing.length > 0 && (
        <div className="pill warn" style={{ display: "block", marginTop: "0.714rem" }}>
          <Camera size={11} /> Missing proof screenshot with ip a / ipconfig on: {shotMissing.map((n) => n.data.label).join(", ")}
        </div>
      )}

      <div className="row" style={{ gap: "1.429rem", marginTop: "1.429rem", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <div className="sidebar-section" style={{ padding: "0.286rem 0" }}>
            <span>
              <ShieldCheck size={12} /> Report completeness · {reportPct}%
            </span>
          </div>
          {REPORT_ITEMS.map((item) => (
            <label key={item} style={{ display: "flex", gap: "0.571rem", alignItems: "flex-start", padding: "0.214rem 0", fontSize: "0.929rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={!!obj.reportDone[item]}
                onChange={(e) => save({ ...obj, reportDone: { ...obj.reportDone, [item]: e.target.checked } })}
                style={{ flex: "none", marginTop: "0.143rem" }}
              />
              <span style={{ color: obj.reportDone[item] ? "var(--text-dim)" : "var(--text)" }}>{item}</span>
            </label>
          ))}
        </div>
        <div style={{ flex: 1 }}>
          <div className="sidebar-section" style={{ padding: "0.286rem 0" }}>Findings ({findings.length})</div>
          {findings.length === 0 && <div className="hint">Log findings in the Intel tab.</div>}
          {findings.map((f) => (
            <div key={f.id} className="row" style={{ alignItems: "center", padding: "0.143rem 0" }}>
              <span className="pill" style={{ flex: "none" }}>{f.severity}</span>
              <span style={{ flex: 1 }}>{f.title || "(untitled)"}</span>
              <span className="hint">{f.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
