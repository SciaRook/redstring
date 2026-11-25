import { errorMessage } from "../../lib/errors"
import { useCallback, useEffect, useMemo, useState, type DragEvent } from "react"
import { fileToDataUrl } from "../../lib/file"
import { useTranslation } from "react-i18next"
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
  reconnectEdge,
  ReactFlowProvider,
  useReactFlow,
  Connection,
  NodeChange,
  EdgeChange,
  ConnectionMode,
  Viewport,
  getNodesBounds,
} from "@xyflow/react"
import { toPng, toJpeg } from "html-to-image"
import { NodeLibrary, NODE_DND_MIME } from "./NodeLibrary"
import { loadViewport, saveViewport } from "./viewport"
import { nodeViews } from "./nodes"
import { useCanvas } from "../../store/canvas"
import { useTheme } from "../../store/theme"
import { useIntel } from "../../store/intel"
import { useActivity } from "../../store/activity"
import { open, save } from "@tauri-apps/plugin-dialog"
import { api } from "../../lib/api"
import { cssColor } from "../../lib/theme"
import { HOST_STATUSES, STATUS_COLOR, isGroupNode, newNodeData, type CanvasNode, type NodeData } from "./nodeData"
import { isNodeType, nodeView, type NodeType } from "./nodeTypes"
import { EDGE_PATH_TYPE, resolveRouting, type CanvasEdge } from "./edges"
import { handleSide, sideContiguous, type DotDirection } from "./dots"
import { reparent } from "./layout"
import { useCanvasPrefs } from "../../store/canvasPrefs"
import { MicrochipEdge } from "./MicrochipEdge"
import { Undo2, Redo2, Cable, Plus, FileInput, ImageDown, X, Search, Palette } from "lucide-react"
import { nodeMatches } from "./filter"

const edgeTypes = { microchip: MicrochipEdge }

let idSeq = Date.now()
function newId() {
  return `n${(idSeq++).toString(36)}`
}

// Browser file picker for images
// The tauri dialog returns a path, grab the bytes from it
function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

const GROUP_SIZE = { width: 260, height: 180 }

function CanvasLegend() {
  const { t } = useTranslation()
  return (
    <div className="canvas-legend">
      {HOST_STATUSES.map((status) => (
        <span key={status} className="legend-row">
          <span className="ring" style={{ background: STATUS_COLOR[status] }} />
          {t(`canvas.status.${status}`)}
        </span>
      ))}
    </div>
  )
}

function Flow() {
  const { t } = useTranslation()
  const { nodes, edges, caseName, setGraph, select, selectEdge, addNode, undo, redo, commit, mergeScan } = useCanvas()
  const addActivity = useActivity((s) => s.add)
  const rf = useReactFlow()
  const [showTunnels, setShowTunnels] = useState(true)
  const [showLegend, setShowLegend] = useState(false)
  const [dragStart, setDragStart] = useState(false)
  const [note, setNote] = useState("")
  const [libOpen, setLibOpen] = useState(false)
  const [filter, setFilter] = useState("")
  const active = useTheme((s) => s.active)
  const prefs = useCanvasPrefs()

  const importScan = useCallback(async () => {
    const path = await open({
      multiple: false,
      filters: [{ name: "Scan import", extensions: ["xml", "gnmap", "nmap", "nessus"] }],
    })
    if (typeof path !== "string") return
    try {
      const result = await api.importScan(path)
      const { added, updated } = mergeScan(result.hosts)
      const findings = useIntel.getState().mergeFindings(result.findings)
      setNote(t("canvas.imported", { count: result.hosts.length, added, updated, findings }))
      addActivity(t("intel.activity.auto.scan", { count: result.hosts.length, findings }), "scan")
      setTimeout(() => rf.fitView({ duration: 300 }), 50)
    } catch (e) {
      setNote(errorMessage(e))
    }
    setTimeout(() => setNote(""), 4000)
  }, [mergeScan, rf, t])

  const exportImage = useCallback(async () => {
    if (nodes.length === 0) {
      setNote(t("canvas.nothingToExport"))
      setTimeout(() => setNote(""), 4000)
      return
    }
    const path = await save({
      defaultPath: `${caseName || "canvas"}.png`,
      filters: [
        { name: "PNG image", extensions: ["png"] },
        { name: "JPEG image", extensions: ["jpg", "jpeg"] },
      ],
    })
    if (!path) return
    const el = document.querySelector<HTMLElement>(".react-flow__viewport")
    if (!el) return
    // Fit the whole graph at 1:1 regardless of current pan/zoom
    const bounds = getNodesBounds(nodes)
    const pad = 40
    const width = Math.ceil(bounds.width + pad * 2)
    const height = Math.ceil(bounds.height + pad * 2)
    const opts = {
      backgroundColor: cssColor("--bg", "#0d1117"),
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${-bounds.x + pad}px, ${-bounds.y + pad}px)`,
      },
    }
    try {
      const jpg = /\.jpe?g$/i.test(path)
      const dataUrl = jpg ? await toJpeg(el, { ...opts, quality: 0.95 }) : await toPng(el, opts)
      await api.exportImage(path, dataUrl)
      setNote(t("canvas.imageSaved"))
    } catch (e) {
      setNote(errorMessage(e))
    }
    setTimeout(() => setNote(""), 4000)
  }, [nodes, caseName, t])

  const styledEdges = useMemo<CanvasEdge[]>(
    () => {
      const tunnelC = cssColor("--warn", "#d29922")
      const pivotC = cssColor("--accent", "#e23b3b")
      const defC = cssColor("--muted-2", "#55606e")
      return edges
        .filter((e) => showTunnels || e.data?.kind !== "tunnel")
        .map((e) => {
          const d = e.data ?? {}
          const tunnel = d.kind === "tunnel"
          const color = d.color || (tunnel ? tunnelC : d.kind === "pivot" ? pivotC : defC)
          const dash = d.style === "dashed" ? "6 4" : d.style === "dotted" ? "2 3" : tunnel ? "5 4" : undefined
          const badge = tunnel
            ? [d.tool, d.listen && `→ ${d.listen}`].filter(Boolean).join(" ")
            : d.label
          return {
            ...e,
            label: badge,
            animated: tunnel && !!d.active,
            type: EDGE_PATH_TYPE[resolveRouting(d, prefs.edgeRouting, prefs.edgeRoutingByKind)],
            style: { stroke: color, strokeWidth: tunnel ? 2 : 1.5, strokeDasharray: dash },
            labelStyle: { fill: "var(--text)", fontSize: "var(--fz-xs)" },
            labelBgStyle: { fill: "var(--surface-2)" },
            sourceHandle: e.sourceHandle ?? "r0",
            targetHandle: e.targetHandle ?? "l0",
          }
        })
    }, [edges, showTunnels, active, prefs.edgeRouting, prefs.edgeRoutingByKind]
  )

  const sortedNodes = useMemo(
    () => [...nodes].sort((a, b) => (isGroupNode(a) ? 0 : 1) - (isGroupNode(b) ? 0 : 1)),
    [nodes]
  )

  const displayNodes = useMemo(() => {
    if (!filter.trim()) return sortedNodes
    return sortedNodes.map((n) =>
      nodeMatches(n, filter) ? n : { ...n, className: [n.className, "dimmed"].filter(Boolean).join(" ") }
    )
  }, [sortedNodes, filter])

  const onNodesChange = useCallback(
    (changes: NodeChange<CanvasNode>[]) => {
      if (changes.some((c) => c.type === "position" && c.dragging) && !dragStart) {
        commit()
        setDragStart(true)
      }
      if (changes.every((c) => c.type !== "position" || !c.dragging)) setDragStart(false)
      setGraph(applyNodeChanges(changes, nodes), edges)
    },
    [nodes, edges, setGraph, commit, dragStart]
  )

  const onEdgesChange = useCallback(
    (changes: EdgeChange<CanvasEdge>[]) => setGraph(nodes, applyEdgeChanges(changes, edges)),
    [nodes, edges, setGraph]
  )

  const onConnect = useCallback(
    (c: Connection) => {
      // First time a dot is used, mark ingress/egress
      const mark = (data: NodeData, handle: string | null, dir: DotDirection): NodeData => {
        if (!handle) return data
        const dots = data.dots ?? {}
        if (dots[handle]?.dir) return data
        return { ...data, dots: { ...dots, [handle]: { ...dots[handle], dir } } }
      }
      const withDir = nodes.map((n) => {
        let data = n.data
        if (n.id === c.source) data = mark(data, c.sourceHandle, "out")
        if (n.id === c.target) data = mark(data, c.targetHandle, "in")
        return data === n.data ? n : { ...n, data }
      })
      setGraph(
        withDir,
        addEdge<CanvasEdge>({ ...c, id: newId(), data: { kind: "network", style: "solid" } }, edges),
        true
      )
    },
    [nodes, edges, setGraph]
  )

  const onReconnect = useCallback(
    (oldEdge: CanvasEdge, newConn: Connection) => {
      const next = reconnectEdge(oldEdge, newConn, edges)
      const movedSource = newConn.source !== oldEdge.source || newConn.sourceHandle !== oldEdge.sourceHandle
      const vacNode = movedSource ? oldEdge.source : oldEdge.target
      const vacHandle = movedSource ? oldEdge.sourceHandle : oldEdge.targetHandle
      const vacSide = vacHandle ? handleSide(vacHandle) : undefined
      if (vacSide && !sideContiguous(next, vacNode, vacSide)) return
      setGraph(nodes, next, true)
    },
    [nodes, edges, setGraph]
  )

  const create = useCallback(
    (type: Exclude<NodeType, "image">, pos?: { x: number; y: number }) => {
      const at = pos ?? rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
      const position = pos ? at : { x: at.x + Math.random() * 60, y: at.y + Math.random() * 60 }
      addNode({
        id: newId(),
        type: nodeView(type),
        position,
        data: newNodeData(type, t(`canvas.nodeTypes.${type}`)),
        ...(type === "group" ? { style: GROUP_SIZE } : {}),
      })
    },
    [rf, addNode, t]
  )

  const addImage = useCallback(
    async (pos?: { x: number; y: number }, file?: File) => {
      if (!caseName) return
      const f = file ?? (await pickImageFile())
      if (!f) return
      try {
        const name = await api.saveImage(caseName, await fileToDataUrl(f))
        const at = pos ?? rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
        addNode({
          id: newId(),
          type: "image",
          position: at,
          data: { label: f.name || "image", type: "image", image: name },
          style: { width: 220, height: 160 },
        })
      } catch (err) {
        setNote(errorMessage(err))
        setTimeout(() => setNote(""), 4000)
      }
    },
    [caseName, rf, addNode]
  )

  const pick = useCallback(
    (type: NodeType) => {
      if (type === "image") void addImage()
      else create(type)
      setLibOpen(false)
    },
    [create, addImage]
  )

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
      const images = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"))
      if (images.length > 0) {
        for (const f of images) void addImage(pos, f)
        return
      }
      const type = e.dataTransfer.getData(NODE_DND_MIME)
      if (!isNodeType(type)) return
      if (type === "image") void addImage(pos)
      else create(type, pos)
      setLibOpen(false)
    },
    [rf, create, addImage]
  )

  // Paste an image to drop it on the canvas, unless an input/textarea has focus
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return
      const images = Array.from(e.clipboardData?.items ?? []).filter((i) => i.type.startsWith("image/"))
      if (images.length === 0) return
      e.preventDefault()
      const pos = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
      for (const it of images) {
        const f = it.getAsFile()
        if (f) void addImage(pos, f)
      }
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [rf, addImage])

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }, [])

  const onDragStop = useCallback(
    (node: CanvasNode) => {
      const cur = useCanvas.getState().nodes
      const next = reparent(cur, node.id)
      if (next !== cur) setGraph(next, useCanvas.getState().edges, true)
    },
    [setGraph]
  )

  const savedVp = useMemo(() => (caseName ? loadViewport(caseName) : null), [caseName])

  return (
    <div className="view">
      <div className="main u-flex-1">
        <div className="toolbar">
          <div className="node-library-anchor">
            <button className="icon-btn" onClick={() => setLibOpen((v) => !v)}>
              {libOpen ? <X size={14} /> : <Plus size={14} />} {t("canvas.addNode")}
            </button>
            {libOpen && <NodeLibrary onPick={pick} onClose={() => setLibOpen(false)} />}
          </div>
          <div className="toolbar-search">
            <Search size={13} />
            <input placeholder={t("canvas.find")} value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
          <span className="spacer" />
          {note && <span className="pill ok">{note}</span>}
          <button className="icon-btn" onClick={importScan}>
            <FileInput size={14} /> {t("canvas.importScan")}
          </button>
          <button className="icon-btn" onClick={exportImage}>
            <ImageDown size={14} /> {t("canvas.exportImage")}
          </button>
          <button className="icon-btn" onClick={() => setShowTunnels((v) => !v)}>
            <Cable size={14} /> {showTunnels ? t("canvas.hideTunnels") : t("canvas.showTunnels")}
          </button>
          <button className="icon-btn" onClick={() => setShowLegend((v) => !v)}>
            <Palette size={14} /> {showLegend ? t("canvas.hideLegend") : t("canvas.showLegend")}
          </button>
          <button className="icon-btn" title={t("canvas.undo")} onClick={undo}>
            <Undo2 size={14} />
          </button>
          <button className="icon-btn" title={t("canvas.redo")} onClick={redo}>
            <Redo2 size={14} />
          </button>
        </div>
        <div className="canvas-host" onDrop={onDrop} onDragOver={onDragOver}>
          {showLegend && <CanvasLegend />}
          <ReactFlow
            key={caseName}
            nodes={displayNodes}
            edges={styledEdges}
            nodeTypes={nodeViews}
            edgeTypes={edgeTypes}
            elevateNodesOnSelect={false}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            defaultViewport={savedVp ?? undefined}
            fitView={!savedVp}
            onConnect={onConnect}
            onReconnect={onReconnect}
            onMoveEnd={(_, vp: Viewport) => { if (caseName) saveViewport(caseName, vp) }}
            connectionMode={ConnectionMode.Loose}
            onNodeClick={(_, n) => select(n.id)}
            onEdgeClick={(_, e) => selectEdge(e.id)}
            onPaneClick={() => {
              select(null)
              setLibOpen(false)
            }}
            onPaneContextMenu={(e) => e.preventDefault()}
            deleteKeyCode={["Delete", "Backspace"]}
            multiSelectionKeyCode={["Shift", "Control", "Meta"]}
            onNodesDelete={() => commit()}
            onNodeDragStop={(_, node) => onDragStop(node)}
            minZoom={0.2}
            snapToGrid
            snapGrid={[15, 15]}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={16} color={cssColor("--surface-2", "#1b222c")} />
            <Controls />
            <MiniMap<CanvasNode>
              pannable
              zoomable
              style={{ background: "var(--surface-1)" }}
              nodeColor={(n) => (isGroupNode(n) ? "transparent" : cssColor("--line", "#2b3542"))}
              nodeStrokeColor={(n) => (isGroupNode(n) ? cssColor("--node-group-border", "#5a7bb0") : "transparent")}
              nodeStrokeWidth={2}
              maskColor="rgba(0,0,0,0.5)"
            />
          </ReactFlow>
        </div>
      </div>
    </div>
  )
}

export default function NetworkCanvas() {
  return (
    <ReactFlowProvider>
      <Flow />
    </ReactFlowProvider>
  )
}
