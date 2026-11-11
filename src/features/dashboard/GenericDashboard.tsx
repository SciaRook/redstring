import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useIntel } from "../../store/intel";
import { STATUS_COLOR, Status } from "../canvas/types";
import { open } from "@tauri-apps/plugin-dialog"
import { Target, Archive, FolderOutput } from "lucide-react";

interface GenericObjectives {
  hostsDone: Record<string, boolean>
}

const DEFAULT: GenericObjectives = { hostsDone: {} }

export default function GenericDashboard() {
  const { current } = useApp()
  const { nodes } = useCanvas()
  const { findings } = useIntel()
  const [obj, setObj] = useState<GenericObjectives>(DEFAULT)
  const [snapCount, setSnapCount] = useState(0)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    if (current) api.listSnapshots(current.meta.name).then((s) => setSnapCount(s.length))
  }, [current?.meta.name])

  useEffect(() => {
    if (!current) return
    api.readCaseDoc<GenericObjectives | []>(current.meta.name, "objectives.json").then((d) => {
      setObj(Array.isArray(d) ? DEFAULT : { hostsDone: d.hostsDone ?? {} })
    })
  }, [current?.meta.name])

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(""), 4000)
  }

  const save = (next: GenericObjectives) => {
    setObj(next)
    if (current) void api.writeCaseDoc(current.meta.name, "objectives.json", next)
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

  if (!current) return <div className="panel">Open a case.</div>

  const hosts = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type))
  const doneCount = hosts.filter((n) => obj.hostsDone[n.id]).length
  const pct = hosts.length ? Math.round((doneCount / hosts.length) * 100) : 0
  const setDone = (id: string, v: boolean) => save({ hostsDone: { ...obj.hostsDone, [id]: v } })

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
      </div>

      <div style={{ margin: "1.143rem 0", background: "var(--bg-1)", border: "1px solid var(--line)", borderRadius: "0.714rem", padding: "1.143rem" }}>
        <div className="row" style={{ alignItems: "baseline" }}>
          <span style={{ fontSize: "2.429rem", fontWeight: 700, color: hosts.length > 0 && doneCount === hosts.length ? "var(--ok)" : "var(--text)" }}>
            {doneCount}
          </span>
          <span className="hint">of {hosts.length} hosts done · {pct}%</span>
          <span className="spacer" />
          <span className="pill">
            <Target size={11} /> {findings.length} findings
          </span>
        </div>
        <div style={{ height: "0.714rem", background: "var(--bg-3)", borderRadius: "0.429rem", marginTop: "0.714rem", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: hosts.length > 0 && doneCount === hosts.length ? "var(--ok)" : "var(--accent)" }} />
        </div>
      </div>

      <div className="sidebar-section" style={{ padding: "0.286rem 0" }}>Hosts</div>
      {hosts.length === 0 && <div className="hint">Add host nodes on the canvas or import a scan to populate this.</div>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {["Host", "Status", "Done"].map((h) => (
              <th key={h} style={{ textAlign: "left", fontSize: "0.786rem", color: "var(--text-dim)", padding: "0.429rem 0.571rem" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hosts.map((n) => (
            <tr key={n.id} style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "0.429rem 0.571rem" }}>
                {n.data.label} <span className="mono hint">{n.data.ip}</span>
              </td>
              <td style={{ padding: "0.429rem 0.571rem" }}>
                <span className="ring" style={{ background: STATUS_COLOR[(n.data.status as Status) ?? "unscanned"], display: "inline-block" }} />{" "}
                {n.data.status ?? "unscanned"}
              </td>
              <td style={{ padding: "0.429rem 0.571rem" }}>
                <input type="checkbox" checked={!!obj.hostsDone[n.id]} onChange={(e) => setDone(n.id, e.target.checked)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="sidebar-section" style={{ padding: "0.286rem 0", marginTop: "1.429rem" }}>Findings ({findings.length})</div>
      {findings.length === 0 && <div className="hint">Log findings in the Intel tab.</div>}
      {findings.map((f) => (
        <div key={f.id} className="row" style={{ alignItems: "center", padding: "0.143rem 0" }}>
          <span className="pill" style={{ flex: "none" }}>{f.severity}</span>
          <span style={{ flex: 1 }}>{f.title || "(untitled)"}</span>
          <span className="hint">{f.status}</span>
        </div>
      ))}
    </div>
  )
}
