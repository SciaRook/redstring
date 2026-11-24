import { memo, useEffect, useMemo, useState } from "react"
import { Handle, Position, NodeProps, NodeResizer, useNodeConnections, useNodeId, useUpdateNodeInternals } from "@xyflow/react"
import { convertFileSrc } from "@tauri-apps/api/core"
import {
  ArrowLeft,
  ArrowRight,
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
  Waypoints,
  Lock,
  Milestone,
  Cloud,
  Wifi,
  FolderTree,
  Mail,
  FileKey,
  Users,
  Container,
  ShipWheel,
  Layers,
  Image as ImageIcon,
} from "lucide-react"
import { HostData, HostNode, HostType, STATUS_COLOR, DotMeta, dotsForSide, nextDir, NodeIcon, nodeTypeDef } from "./types"
import { useCanvas } from "../../store/canvas"
import { useApp, resolveImage, storageBase } from "../../store/app"

const ICONS: Record<NodeIcon, typeof Server> = {
  terminal: Terminal,
  monitor: Monitor,
  server: Server,
  crown: Crown,
  globe: Globe,
  database: Database,
  shield: Shield,
  network: Network,
  box: Box,
  "sticky-note": StickyNote,
  "square-terminal": SquareTerminal,
  waypoints: Waypoints,
  lock: Lock,
  milestone: Milestone,
  cloud: Cloud,
  wifi: Wifi,
  "folder-tree": FolderTree,
  mail: Mail,
  "file-key": FileKey,
  users: Users,
  container: Container,
  "ship-wheel": ShipWheel,
  layers: Layers,
  image: ImageIcon,
}

function SideDots({ data, plain }: { data: HostData; plain?: boolean }) {
  const id = useNodeId()
  const updateNodeInternals = useUpdateNodeInternals()
  const { updateNode } = useCanvas()
  const conns = useNodeConnections({ id: id ?? undefined })
  const [editing, setEditing] = useState<string | null>(null)
  const used = new Set<string>()
  for (const c of conns) {
    if (c.source === id && c.sourceHandle) used.add(c.sourceHandle)
    if (c.target === id && c.targetHandle) used.add(c.targetHandle)
  }
  const dots = data.dots ?? {}
  const hasMeta = (h: string) => !!(dots[h]?.iface || dots[h]?.dir)
  // A dot stays while it has a connection OR its own metadata
  const occupied = new Set(used)
  for (const h of Object.keys(dots)) if (hasMeta(h)) occupied.add(h)
  const left = dotsForSide([...occupied], "l")
  const right = dotsForSide([...occupied], "r")
  // Re-measure handles when a dot is added or repositioned
  useEffect(() => {
    if (id) updateNodeInternals(id)
  }, [id, left.length, right.length, updateNodeInternals])
  const setMeta = (h: string, patch: Partial<DotMeta>) => {
    if (id) updateNode(id, { dots: { ...dots, [h]: { ...dots[h], ...patch } } })
  }
  // Arrow direction depends on side
  const glyph = (dir: "in" | "out" | undefined, side: "l" | "r") => {
    if (!dir) return <span className="dot-dir-none" />
    const pointsRight = (dir === "out" && side === "r") || (dir === "in" && side === "l")
    return pointsRight ? <ArrowRight size={9} /> : <ArrowLeft size={9} />
  }

  const renderDots = (ids: string[], side: "l" | "r") =>
    ids.map((h, i) => {
      const top = `${((i + 1) / (ids.length + 1)) * 100}%`
      const meta = dots[h]
      const show = used.has(h) || hasMeta(h)
      return (
        <div key={h}>
          <Handle id={h} type="source" position={side === "l" ? Position.Left : Position.Right} style={{ top }} />
          {!plain && show && (
            <div className={`dot-chip ${side}`} style={{ top }} onClick={(e) => e.stopPropagation()}>
              <button className="dot-dir nodrag nopan" title="ingress / egress" onClick={() => setMeta(h, { dir: nextDir(meta?.dir) })}>
                {glyph(meta?.dir, side)}
              </button>
              {editing === h ? (
                <input
                  className="dot-iface nodrag nopan"
                  autoFocus
                  defaultValue={meta?.iface ?? ""}
                  onBlur={(e) => {
                    setMeta(h, { iface: e.target.value.trim() || undefined })
                    setEditing(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur()
                    if (e.key === "Escape") setEditing(null)
                  }}
                />
              ) : (
                <span className="dot-iface nodrag nopan" onClick={() => setEditing(h)}>
                  {meta?.iface || "+"}
                </span>
              )}
            </div>
          )}
        </div>
      )
    })

  return (
    <>
      {renderDots(left, "l")}
      {renderDots(right, "r")}
    </>
  )
}

function HostNodeView({ data, selected }: NodeProps<HostNode>) {
  const d = data
  const Icon = nodeIcon(d.type)
  const ring = STATUS_COLOR[d.status ?? "unscanned"]
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={d.color ? { borderColor: d.color } : undefined}>
      <SideDots data={d} />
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
      {d.noteShown && d.note && <div className="n-note">{d.note}</div>}
    </div>
  )
}

function GroupNodeView({ data, selected }: NodeProps<HostNode>) {
  const d = data
  return (
    <div
      className={selected ? "sel" : ""}
      style={{
        width: "100%",
        height: "100%",
        border: `1.5px dashed ${d.color || "var(--node-group-border)"}`,
        borderRadius: "0.714rem",
        background: "var(--node-group-bg)",
      }}
    >
      <NodeResizer minWidth={120} minHeight={80} isVisible={selected} />
      <div
        style={{
          padding: "0.286rem 0.571rem",
          fontSize: "var(--fz-xs)",
          color: "var(--text)",
          background: "var(--node-group-head)",
          borderTopLeftRadius: "0.643rem",
          borderTopRightRadius: "0.643rem",
          borderBottom: `1px dashed ${d.color || "var(--node-group-border)"}`,
        }}
      >
        {d.label} {d.ip && <span className="mono">{d.ip}</span>}
      </div>
    </div>
  )
}

function NoteNodeView({ data, selected }: NodeProps<HostNode>) {
  const d = data
  return (
    <div
      className={`rf-node ${selected ? "sel" : ""}`}
      style={{ background: "var(--node-note-bg)", borderColor: "var(--node-note-border)", maxWidth: "15.714rem" }}
    >
      <SideDots data={d} plain />
      <div className="n-body" style={{ color: "var(--text)", whiteSpace: "pre-wrap" }}>
        {d.text || d.label || "note"}
      </div>
    </div>
  )
}

function CommandNodeView({ data, selected }: NodeProps<HostNode>) {
  const d = data
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={{ maxWidth: "18.571rem" }}>
      <SideDots data={d} plain />
      <div className="n-head">
        <SquareTerminal size={14} />
        <span>{d.label || "command"}</span>
      </div>
      <div className="n-body mono" style={{ whiteSpace: "pre-wrap", color: "var(--ok)" }}>
        {d.text}
      </div>
    </div>
  )
}

function ImageNodeView({ data, selected }: NodeProps<HostNode>) {
  const d = data
  const { nameIndex, current, settings } = useApp()
  const src = useMemo(() => {
    if (!d.image || !current || !settings) return ""
    const p = resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), d.image)
    return p ? convertFileSrc(p) : ""
  }, [d.image, current, settings, nameIndex])
  return (
    <div className={`rf-node img-node ${selected ? "sel" : ""}`} style={d.color ? { borderColor: d.color } : undefined}>
      <NodeResizer minWidth={80} minHeight={60} isVisible={selected} keepAspectRatio />
      <SideDots data={d} plain />
      {src ? (
        <img src={src} alt={d.label || "image"} draggable={false} />
      ) : (
        <div className="img-empty">
          <ImageIcon size={18} />
          <span>{d.label || "image"}</span>
        </div>
      )}
      {d.noteShown && d.note && <div className="img-note">{d.note}</div>}
    </div>
  )
}

export const nodeTypes = {
  host: memo(HostNodeView),
  group: memo(GroupNodeView),
  note: memo(NoteNodeView),
  command: memo(CommandNodeView),
  image: memo(ImageNodeView),
}

export function nodeIcon(type: HostType): typeof Server {
  return ICONS[nodeTypeDef(type).icon] ?? Box
}
