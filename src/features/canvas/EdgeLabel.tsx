import { EdgeLabelRenderer, useReactFlow } from "@xyflow/react"
import { useMemo, type ReactNode } from "react"
import { useCanvas } from "../../store/canvas"
import { makePathSampler } from "./edgePath"
import type { Waypoint } from "./edges"

export function EdgeLabel({
  id,
  path,
  anchor,
  t = 0.5,
  children,
}: {
  id: string
  path: string
  anchor: Waypoint
  t?: number
  children: ReactNode
}) {
  const rf = useReactFlow()
  const sampler = useMemo(() => makePathSampler(path), [path])
  const pos = sampler.length > 0 ? sampler.pointAt(t) : anchor

  // Project the cursor onto the path and keep only how far along it landed
  const onDrag = (client: { x: number; y: number }) => {
    if (sampler.length === 0) return
    const p = rf.screenToFlowPosition(client)
    const nextT = sampler.nearestT({ x: p.x, y: p.y })
    const store = useCanvas.getState()
    const edges = store.edges.map((e) => (e.id === id ? { ...e, data: { ...(e.data ?? {}), labelT: nextT } } : e))
    store.setGraph(store.nodes, edges)
  }

  return (
    <EdgeLabelRenderer>
      <div
        className="edge-label nodrag nopan"
        style={{ transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)` }}
        title="drag along the edge, double-click to re-centre"
        onPointerDown={(e) => {
          e.stopPropagation()
          e.currentTarget.setPointerCapture(e.pointerId)
          useCanvas.getState().commit()
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) onDrag({ x: e.clientX, y: e.clientY })
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          useCanvas.getState().updateEdge(id, { labelT: undefined })
        }}
      >
        {children}
      </div>
    </EdgeLabelRenderer>
  )
}
