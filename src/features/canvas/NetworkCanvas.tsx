import { useCallback, useMemo, useState } from "react"
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
  ReactFlowProvider,
  useReactFlow,
  Connection,
  NodeChange,
  EdgeChange,
  MarkerType,
} from "@xyflow/react"
import { nodeTypes } from "./nodes"
import Inspector from "./Inspector"
import { useCanvas } from "../../store/canvas"
import { useTheme } from "../../store/theme"
import { open } from "@tauri-apps/plugin-dialog"
import { api } from "../../lib/api"
import { cssColor } from "../../lib/theme"
import { HostNode, RedEdge, HostType, defaultOs, TYPE_LABEL } from "./types"
import { Undo2, Redo2, Cable, Plus, FileInput, PanelRightClose, PanelRight } from "lucide-react"

const ADD_TYPES: HostType[] = ["attacker", "windows", "linux", "dc", "web", "db", "firewall", "router", "generic", "note", "command"]

let idSeq = Date.now()
function newId() {
  return `n${(idSeq++).toString(36)}`
}

function Flow() {
  const { nodes, edges, setGraph, select, selectEdge, addNode, undo, redo, commit, mergeScan } = useCanvas()
  const rf = useReactFlow()
  const [showTunnels, setShowTunnels] = useState(true)
  const [dragStart, setDragStart] = useState(false)
  const [note, setNote] = useState("")
  const active = useTheme((s) => s.active)

  const [inspectorOpen, setInspectorOpen] = useState(() => {
    try { return localStorage.getItem("rs.inspector") !== "closed"} catch { return true }
  })
  const toggleInspector = () => {
    setInspectorOpen((v) => {
      const nv = !v
      try { localStorage.setItem("rs.inspector", nv ? "open" : "closed") } catch {}
      return nv
    })
  }

  const importScan = useCallback(async () => {
    const path = await open({
      multiple: false,
      filters: [{ name: "Nmap scan", extensions: ["xml", "gnmap", "nmap"] }],
    })
    if (typeof path !== "string") return
    try {
      const hosts = await api.importScan(path)
      const { added, updated } = mergeScan(hosts)
      setNote(`Imported ${hosts.length} hosts: ${added} new, ${updated} updated`)
      setTimeout(() => rf.fitView({ duration: 300 }), 50)
    } catch (e) {
      setNote(String(e))
    }
    setTimeout(() => setNote(""), 4000)
  }, [mergeScan, rf])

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
            markerEnd: { type: MarkerType.ArrowClosed, color },
            style: { stroke: color, strokeWidth: tunnel ? 2 : 1.5, strokeDasharray: dash },
            labelStyle: { fill: "var(--text)", fontSize: "0.786rem" },
            labelBgStyle: { fill: "var(--bg-2)" },
          }
        })
    }, [edges, showTunnels, active]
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
    (c: Connection) =>
      setGraph(
        nodes,
        addEdge({ ...c, id: newId(), data: { kind: "network", style: "solid" } }, edges) as RedEdge[],
        true
      ),
    [nodes, edges, setGraph]
  )

  const create = useCallback(
    (type: HostType) => {
      const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
      const rfType = type === "note" ? "note" : type === "command" ? "command" : type === "group" ? "group" : "host"
      addNode({
        id: newId(),
        type: rfType,
        position: { x: c.x + Math.random() * 60, y: c.y + Math.random() * 60 },
        data: { label: TYPE_LABEL[type], type, os: defaultOs(type), status: "unscanned" },
      })
    },
    [rf, addNode]
  )

  return (
    <div className="view">
      <div className="main" style={{ flex: 1 }}>
        <div className="toolbar">
          <Plus size={14} />
          {ADD_TYPES.map((t) => (
            <button key={t} onClick={() => create(t)} style={{ padding: "0.286rem 0.571rem", fontSize: "0.857rem" }}>
              {TYPE_LABEL[t]}
            </button>
          ))}
          <span className="spacer" />
          {note && <span className="pill ok">{note}</span>}
          <button className="icon-btn" onClick={importScan}>
            <FileInput size={14} /> Import scan
          </button>
          <button className="icon-btn" onClick={() => setShowTunnels((v) => !v)}>
            <Cable size={14} /> {showTunnels ? "Hide tunnels" : "Show tunnels"}
          </button>
          <button className="icon-btn" onClick={undo}>
            <Undo2 size={14} />
          </button>
          <button className="icon-btn" onClick={redo}>
            <Redo2 size={14} />
          </button>
          <button className="icon-btn" onClick={toggleInspector} title={inspectorOpen ? "Hide inspector" : "Show inspector"}>
            {inspectorOpen ? <PanelRightClose size={14} /> : <PanelRight size={14} />}
          </button>
        </div>
        <div className="canvas-host">
          <ReactFlow
            nodes={nodes}
            edges={styledEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, n) => select(n.id)}
            onEdgeClick={(_, e) => selectEdge(e.id)}
            onPaneClick={() => select(null)}
            onPaneContextMenu={(e) => e.preventDefault()}
            onDoubleClick={() => create("generic")}
            deleteKeyCode={["Delete", "Backspace"]}
            onNodesDelete={() => commit()}
            fitView
            minZoom={0.2}
            snapToGrid
            snapGrid={[15, 15]}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={16} color={cssColor("--bg-2", "#1b222c")} />
            <Controls />
            <MiniMap pannable zoomable style={{ background: "var(--bg-1)" }} nodeColor={cssColor("--line", "#2b3542")} maskColor="rgba(0,0,0,0.5)" />
          </ReactFlow>
        </div>
      </div>
      {inspectorOpen && <Inspector />}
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
