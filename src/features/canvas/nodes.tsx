import { memo, useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Handle, Position, NodeProps, NodeResizer, type Node, useNodeConnections, useNodeId, useUpdateNodeInternals } from "@xyflow/react"
import { convertFileSrc } from "@tauri-apps/api/core"
import { ArrowLeft, ArrowRight, SquareTerminal, Image as ImageIcon } from "lucide-react"
import { STATUS_COLOR, type GroupData, type ImageData, type MachineNode, type TextData } from "./nodeData"
import { dotsForSide, nextDirection, type DotDirection, type DotMeta, type DotSide } from "./dots"
import { nodeIcon } from "./nodeTypes"
import { filledFields, shownOnCanvas, textValue, type FieldDef } from "./nodeFields"
import { useCanvas } from "../../store/canvas"
import { useApp, resolveImage, storageBase } from "../../store/app"

function SideDots({ dots = {}, plain }: { dots?: Record<string, DotMeta>; plain?: boolean }) {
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
  const glyph = (dir: DotDirection | undefined, side: DotSide) => {
    if (!dir) return <span className="dot-dir-none" />
    const pointsRight = (dir === "out" && side === "r") || (dir === "in" && side === "l")
    return pointsRight ? <ArrowRight size={9} /> : <ArrowLeft size={9} />
  }

  const renderDots = (ids: string[], side: DotSide) =>
    ids.map((h, i) => {
      const top = `${((i + 1) / (ids.length + 1)) * 100}%`
      const meta = dots[h]
      const show = used.has(h) || hasMeta(h)
      return (
        <div key={h}>
          <Handle id={h} type="source" position={side === "l" ? Position.Left : Position.Right} style={{ top }} />
          {!plain && show && (
            <div className={`dot-chip ${side}`} style={{ top }} onClick={(e) => e.stopPropagation()}>
              <button className="dot-dir nodrag nopan" title="ingress / egress" onClick={() => setMeta(h, { dir: nextDirection(meta?.dir) })}>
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

function StructureDots() {
  return (
    <>
      <Handle id="l0" type="source" position={Position.Left} />
      <Handle id="r0" type="source" position={Position.Right} />
    </>
  )
}

function isMono(field: FieldDef): boolean {
  return (field.input === "text" || field.input === "lines") && field.mono === true
}

function HostNodeView({ data, selected }: NodeProps<MachineNode>) {
  const { t } = useTranslation()
  const d = data
  const Icon = nodeIcon(d.type)
  const ring = STATUS_COLOR[d.status]
  const ports = d.ports ?? []
  const filled = filledFields(d.type, d.fields)
  const canvasFields = filled.filter(({ field }) => shownOnCanvas(field))
  const raisedFlags = filled.filter(({ field }) => field.input === "flag")
  // The label is often the hostname already
  const hostname = d.hostname !== d.label ? d.hostname : undefined
  const hasBody = d.ip || hostname || ports.length > 0 || canvasFields.length > 0
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={d.color ? { borderColor: d.color } : undefined}>
      <SideDots dots={d.dots} />
      <div className="n-head">
        <span className="ring" style={{ background: ring }} />
        <Icon size={14} />
        <span className="n-label">{d.label || "host"}</span>
        {d.role && <span className="tag">{d.role}</span>}
      </div>
      {hasBody && (
        <div className="n-body">
          {d.ip && <span className="mono">{d.ip}</span>}
          {hostname && <span className="mono">{hostname}</span>}
          {d.os && <span>{d.os}</span>}
          {canvasFields.map(({ field, value }) => (
            <span key={field.key} className={isMono(field) ? "mono" : undefined}>
              {textValue(value)}
            </span>
          ))}
          {ports.length > 0 && <span className="mono">{ports.map((p) => p.port).join(", ")}</span>}
        </div>
      )}
      {raisedFlags.length > 0 && (
        <div className="n-flags">
          {raisedFlags.map(({ field }) => (
            <span key={field.key} className="n-flag">
              {t(`canvas.fields.${d.type}.${field.key}.chip`)}
            </span>
          ))}
        </div>
      )}
      {d.noteShown && d.note && <div className="n-note">{d.note}</div>}
    </div>
  )
}

function GroupNodeView({ data, selected }: NodeProps<Node<GroupData>>) {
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
        {d.label}
      </div>
    </div>
  )
}

function NoteNodeView({ data, selected }: NodeProps<Node<TextData>>) {
  const d = data
  return (
    <div
      className={`rf-node ${selected ? "sel" : ""}`}
      style={{ background: "var(--node-note-bg)", borderColor: "var(--node-note-border)", maxWidth: "15.714rem" }}
    >
      <StructureDots />
      <div className="n-body" style={{ color: "var(--text)", whiteSpace: "pre-wrap" }}>
        {d.text || d.label || "note"}
      </div>
    </div>
  )
}

function CommandNodeView({ data, selected }: NodeProps<Node<TextData>>) {
  const d = data
  return (
    <div className={`rf-node ${selected ? "sel" : ""}`} style={{ maxWidth: "18.571rem" }}>
      <StructureDots />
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

function ImageNodeView({ data, selected }: NodeProps<Node<ImageData>>) {
  const d = data
  const { nameIndex, current, settings } = useApp()
  const src = useMemo(() => {
    if (!d.image || !current || !settings) return ""
    const p = resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), settings.vaultRoot, d.image)
    return p ? convertFileSrc(p) : ""
  }, [d.image, current, settings, nameIndex])
  return (
    <div className={`rf-node img-node ${selected ? "sel" : ""}`} style={d.color ? { borderColor: d.color } : undefined}>
      <NodeResizer minWidth={80} minHeight={60} isVisible={selected} keepAspectRatio />
      <SideDots dots={d.dots} plain />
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

export const nodeViews = {
  host: memo(HostNodeView),
  group: memo(GroupNodeView),
  note: memo(NoteNodeView),
  command: memo(CommandNodeView),
  image: memo(ImageNodeView),
}
