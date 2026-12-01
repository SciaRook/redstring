import { errorMessage, unwrap } from "../../lib/errors"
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
} from "@xyflow/react"
import { NODE_DND_MIME } from "./NodeLibrary"
import { CanvasToolbar } from "./CanvasToolbar"
import { loadViewport, saveViewport } from "./viewport"
import { nodeViews } from "./nodes"
import { useCanvas } from "../../store/canvas"
import { useTheme } from "../../store/theme"
import { api } from "../../lib/api"
import { cssColor } from "../../lib/theme"
import { HOST_STATUSES, STATUS_COLOR, isGroupNode, newNodeData, type CanvasNode, type NodeData } from "./nodeData"
import { isNodeType, nodeView, type NodeType } from "./nodeTypes"
import { type CanvasEdge, type Waypoint } from "./edges"
import { styleEdges } from "./edgeStyle"
import { useCanvasTransfer } from "./useCanvasTransfer"
import { handleSide, sideContiguous, type DotDirection } from "./dots"
import { insertWaypoint } from "./waypoints"
import { reparent } from "./layout"
import { useCanvasPrefs } from "../../store/canvasPrefs"
import { MicrochipEdge } from "./MicrochipEdge"
import { WaypointEdge } from "./WaypointEdge"
import { nodeMatches } from "./filter"

const edgeTypes = { microchip: MicrochipEdge, waypoint: WaypointEdge }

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

// How long the toolbar status pill stays up before clearing
const NOTE_CLEAR_MS = 4000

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
  const { nodes, edges, caseName, setGraph, select, selectEdge, selectedEdge, updateEdge, addNode, undo, redo, commit, mergeScan } =
    useCanvas()
  const rf = useReactFlow()
  const [showTunnels, setShowTunnels] = useState(true)
  const [showLegend, setShowLegend] = useState(false)
  const [dragStart, setDragStart] = useState(false)
  const [note, setNote] = useState("")
  const [libOpen, setLibOpen] = useState(false)
  const [edgeToolOpen, setEdgeToolOpen] = useState(false)
  const [placingWaypoint, setPlacingWaypoint] = useState(false)
  const [filter, setFilter] = useState("")
  const active = useTheme((s) => s.active)
  const prefs = useCanvasPrefs()

  const notify = useCallback((message: string) => {
    setNote(message)
    setTimeout(() => setNote(""), NOTE_CLEAR_MS)
  }, [])

  const { importScan, exportImage } = useCanvasTransfer(nodes, caseName, mergeScan, notify)

  const styledEdges = useMemo<CanvasEdge[]>(
    () => styleEdges(edges, { showTunnels, routing: prefs.edgeRouting, routingByKind: prefs.edgeRoutingByKind }),
    // `active` recomputes colours when the theme switches
    [edges, showTunnels, active, prefs.edgeRouting, prefs.edgeRoutingByKind],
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
        const name = unwrap(await api.saveImage(caseName, await fileToDataUrl(f)))
        const at = pos ?? rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
        addNode({
          id: newId(),
          type: "image",
          position: at,
          data: { label: f.name || "image", type: "image", image: name },
          style: { width: 220, height: 160 },
        })
      } catch (err) {
        notify(errorMessage(err))
      }
    },
    [caseName, rf, addNode, notify]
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

  // Approximate node centre for ordering a new pin into the right leg of the edge
  const nodeCenter = useCallback(
    (id: string): Waypoint => {
      const node = rf.getNode(id)
      if (!node) return { x: 0, y: 0 }
      const width = node.measured?.width ?? 0
      const height = node.measured?.height ?? 0
      return { x: node.position.x + width / 2, y: node.position.y + height / 2 }
    },
    [rf]
  )

  const placeWaypoint = useCallback(
    (clientX: number, clientY: number) => {
      if (!selectedEdge) {
        notify(t("canvas.selectEdgeFirst"))
        return
      }
      const edge = edges.find((e) => e.id === selectedEdge)
      if (!edge) return
      const at = rf.screenToFlowPosition({ x: clientX, y: clientY })
      const next = insertWaypoint(nodeCenter(edge.source), nodeCenter(edge.target), edge.data?.waypoints ?? [], {
        x: at.x,
        y: at.y,
      })
      updateEdge(edge.id, { waypoints: next })
    },
    [selectedEdge, edges, rf, nodeCenter, updateEdge, notify, t]
  )

  const toggleEdgeTool = useCallback(() => {
    setEdgeToolOpen((open) => {
      if (open) setPlacingWaypoint(false)
      return !open
    })
    setLibOpen(false)
  }, [])

  const savedVp = useMemo(() => (caseName ? loadViewport(caseName) : null), [caseName])

  return (
    <div className="view">
      <div className="main u-flex-1">
        <CanvasToolbar
          note={note}
          libOpen={libOpen}
          onToggleLib={() => {
            setLibOpen((v) => !v)
            setEdgeToolOpen(false)
          }}
          onCloseLib={() => setLibOpen(false)}
          onPick={pick}
          edgeToolOpen={edgeToolOpen}
          onToggleEdgeTool={toggleEdgeTool}
          placingWaypoint={placingWaypoint}
          onTogglePlacing={() => setPlacingWaypoint((v) => !v)}
          hasSelectedEdge={!!selectedEdge}
          filter={filter}
          onFilter={setFilter}
          onImportScan={importScan}
          onExportImage={exportImage}
          showTunnels={showTunnels}
          onToggleTunnels={() => setShowTunnels((v) => !v)}
          showLegend={showLegend}
          onToggleLegend={() => setShowLegend((v) => !v)}
          onUndo={undo}
          onRedo={redo}
        />
        <div
          className={`canvas-host${placingWaypoint ? " placing-waypoint" : ""}`}
          onDrop={onDrop}
          onDragOver={onDragOver}
        >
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
            onPaneClick={(e) => {
              if (placingWaypoint) {
                placeWaypoint(e.clientX, e.clientY)
                return
              }
              select(null)
              setLibOpen(false)
              setEdgeToolOpen(false)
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
