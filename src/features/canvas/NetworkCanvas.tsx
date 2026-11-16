import { errorMessage } from "../../lib/errors"
import { useCallback, useMemo, useState, type DragEvent } from "react"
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
import { NodeLibrary, NODE_DND_MIME } from "./NodeLibrary"
import { loadViewport, saveViewport } from "./viewport"
import { nodeTypes } from "./nodes"
import { useCanvas } from "../../store/canvas"
import { useTheme } from "../../store/theme"
import { useIntel } from "../../store/intel"
import { open } from "@tauri-apps/plugin-dialog"
import { api } from "../../lib/api"
import { cssColor } from "../../lib/theme"
import { HostNode, HostData, RedEdge, HostType, nodeTypeDef, EDGE_PATH_TYPE, resolveRouting, sideContiguous, reparent } from "./types"
import { useCanvasPrefs } from "../../store/canvasPrefs"
import { MicrochipEdge } from "./MicrochipEdge"
import { Undo2, Redo2, Cable, Plus, FileInput, X } from "lucide-react"

const edgeTypes = { microchip: MicrochipEdge }

let idSeq = Date.now()
function newId() {
  return `n${(idSeq++).toString(36)}`
}

function Flow() {
  const { t } = useTranslation()
  const { nodes, edges, caseName, setGraph, select, selectEdge, addNode, undo, redo, commit, mergeScan } = useCanvas()
  const rf = useReactFlow()
  const [showTunnels, setShowTunnels] = useState(true)
  const [dragStart, setDragStart] = useState(false)
  const [note, setNote] = useState("")
  const [libOpen, setLibOpen] = useState(false)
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
      setTimeout(() => rf.fitView({ duration: 300 }), 50)
    } catch (e) {
      setNote(errorMessage(e))
    }
    setTimeout(() => setNote(""), 4000)
  }, [mergeScan, rf, t])

  const styledEdges = useMemo<RedEdge[]>(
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
    () => [...nodes].sort((a, b) => (a.type === "group" ? 0 : 1) - (b.type === "group" ? 0 : 1)),
    [nodes]
  )

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      if (changes.some((c) => c.type === "position" && c.dragging) && !dragStart) {
        commit()
        setDragStart(true)
      }
      if (changes.every((c) => c.type !== "position" || !c.dragging)) setDragStart(false)
      setGraph(applyNodeChanges(changes, nodes) as HostNode[], edges)
    },
    [nodes, edges, setGraph, commit, dragStart]
  )

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setGraph(nodes, applyEdgeChanges(changes, edges) as RedEdge[]),
    [nodes, edges, setGraph]
  )

  const onConnect = useCallback(
    (c: Connection) => {
      // First time a dot is used, mark ingress/egress
      const mark = (data: HostData, handle: string | null, dir: "in" | "out"): HostData => {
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
        addEdge({ ...c, id: newId(), data: { kind: "network", style: "solid" } }, edges) as RedEdge[],
        true
      )
    },
    [nodes, edges, setGraph]
  )

  const onReconnect = useCallback(
    (oldEdge: RedEdge, newConn: Connection) => {
      const next = reconnectEdge(oldEdge, newConn, edges) as RedEdge[]
      const movedSource = newConn.source !== oldEdge.source || newConn.sourceHandle !== oldEdge.sourceHandle
      const vacNode = movedSource ? oldEdge.source : oldEdge.target
      const vacHandle = movedSource ? oldEdge.sourceHandle : oldEdge.targetHandle
      if (vacHandle && !sideContiguous(next, vacNode, vacHandle[0] as "l" | "r")) return
      setGraph(nodes, next, true)
    },
    [nodes, edges, setGraph]
  )

  const create = useCallback(
    (type: HostType, pos?: { x: number; y: number }) => {
      const def = nodeTypeDef(type)
      const at = pos ?? rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
      const position = pos ? at : { x: at.x + Math.random() * 60, y: at.y + Math.random() * 60 }
      addNode({
        id: newId(),
        type: def.view,
        position,
        data: { label: def.label, type, os: def.os ?? "", status: "unscanned" },
        ...(def.view === "group" ? { style: { width: 260, height: 180 } } : {}),
      })
    },
    [rf, addNode]
  )

  const pick = useCallback(
    (type: HostType) => {
      create(type)
      setLibOpen(false)
    },
    [create]
  )

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      const type = e.dataTransfer.getData(NODE_DND_MIME) as HostType
      if (!type) return
      create(type, rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
      setLibOpen(false)
    },
    [rf, create]
  )

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }, [])

  const onDragStop = useCallback(
    (node: HostNode) => {
      const cur = useCanvas.getState().nodes
      const next = reparent(cur, node.id)
      if (next !== cur) setGraph(next, useCanvas.getState().edges, true)
    },
    [setGraph]
  )

  const savedVp = useMemo(() => (caseName ? loadViewport(caseName) : null), [caseName])

  return (
    <div className="view">
      <div className="main" style={{ flex: 1 }}>
        <div className="toolbar">
          <div className="node-library-anchor">
            <button className="icon-btn" onClick={() => setLibOpen((v) => !v)}>
              {libOpen ? <X size={14} /> : <Plus size={14} />} {t("canvas.addNode")}
            </button>
            {libOpen && <NodeLibrary onPick={pick} onClose={() => setLibOpen(false)} />}
          </div>
          <span className="spacer" />
          {note && <span className="pill ok">{note}</span>}
          <button className="icon-btn" onClick={importScan}>
            <FileInput size={14} /> {t("canvas.importScan")}
          </button>
          <button className="icon-btn" onClick={() => setShowTunnels((v) => !v)}>
            <Cable size={14} /> {showTunnels ? t("canvas.hideTunnels") : t("canvas.showTunnels")}
          </button>
          <button className="icon-btn" title={t("canvas.undo")} onClick={undo}>
            <Undo2 size={14} />
          </button>
          <button className="icon-btn" title={t("canvas.redo")} onClick={redo}>
            <Redo2 size={14} />
          </button>
        </div>
        <div className="canvas-host" onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            key={caseName}
            nodes={sortedNodes}
            edges={styledEdges}
            nodeTypes={nodeTypes}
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
            onNodesDelete={() => commit()}
            onNodeDragStop={(_, node) => onDragStop(node as HostNode)}
            minZoom={0.2}
            snapToGrid
            snapGrid={[15, 15]}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={16} color={cssColor("--surface-2", "#1b222c")} />
            <Controls />
            <MiniMap
              pannable
              zoomable
              style={{ background: "var(--surface-1)" }}
              nodeColor={(n) => (n.type === "group" ? "transparent" : cssColor("--line", "#2b3542"))}
              nodeStrokeColor={(n) => (n.type === "group" ? cssColor("--node-group-border", "#5a7bb0") : "transparent")}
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
