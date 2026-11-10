import { memo } from "react"
import { Handle, Position, NodeProps } from "@xyflow/react"
import {
  Server,
  Monitor,
  Terminal,
  Crown,
  Globe,
  Database,
  Shield,
  Network,
  Box,
  StickyNote,
  SquareTerminal,
} from "lucide-react"
import { HostData, HostType, STATUS_COLOR, Status } from "./types"

const ICONS: Record<HostType, typeof Server> = {
  attacker: Terminal,
  windows: Monitor,
  linux: Server,
  dc: Crown,
  web: Globe,
  db: Database,
  firewall: Shield,
  router: Network,
  generic: Box,
  group: Box,
  note: StickyNote,
  command: SquareTerminal,
}

function HostNodeView({ data, selected }: NodeProps) {
  const d = data as HostData
  const Icon = ICONS[d.type] ?? Box
  const ring = STATUS_COLOR[(d.status as Status) ?? "unscanned"]
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={d.color ? { borderColor: d.color } : undefined}>
      <Handle type="target" position={Position.Left} />
      <div className="n-head">
        <span className="ring" style={{ background: ring }} />
        <Icon size={14} />
        <span>{d.label || "host"}</span>
        {d.role && <span className="tag">{d.role}</span>}
      </div>
      {(d.ip || d.hostname || (d.ports && d.ports.length > 0)) && (
        <div className="n-body">
          {d.ip && <span className="mono">{d.ip}</span>}
          {d.os && <span>{d.os}</span>}
          {d.ports && d.ports.length > 0 && (
            <span className="mono">{d.ports.map((p) => p.port).join(", ")}</span>
          )}
        </div>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function GroupNodeView({ data, selected }: NodeProps) {
  const d = data as HostData
  return (
    <div
      className={selected ? "sel" : ""}
      style={{
        width: "100%",
        height: "100%",
        border: `1px dashed ${d.color || "var(--node-group-border)"}`,
        borderRadius: "0.714rem",
        background: "rgba(68,147,248,0.05)"
      }}
    >
      <div style={{ padding: "0.286rem 0.571rem", fontSize: "0.786rem", color: "var(--text-dim)" }}>
        {d.label} {d.ip && <span className="mono">{d.ip}</span>}
      </div>
    </div>
  )
}

function NoteNodeView({ data, selected }: NodeProps) {
  const d = data as HostData
  return (
    <div
      className={`rf-node ${selected ? "sel" : ""}`}
      style={{ background: "var(--node-note-bg)", borderColor: "var(--node-note-border)", maxWidth: "15.714rem" }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="n-body" style={{ color: "var(--text)", whiteSpace: "pre-wrap" }}>
        {d.text || d.label || "note"}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function CommandNodeView({ data, selected }: NodeProps) {
  const d = data as HostData
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={{ maxWidth: "18.571rem" }}>
      <Handle type="target" position={Position.Left} />
      <div className="n-head">
        <SquareTerminal size={14} />
        <span>{d.label || "command"}</span>
      </div>
      <div className="n-body mono" style={{ whiteSpace: "pre-wrap", color: "var(--ok)" }}>
        {d.text}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

export const nodeTypes = {
  host: memo(HostNodeView),
  group: memo(GroupNodeView),
  note: memo(NoteNodeView),
  command: memo(CommandNodeView)
}
