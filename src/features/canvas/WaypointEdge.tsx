import { BaseEdge, EdgeLabelRenderer, useReactFlow, type EdgeProps } from "@xyflow/react"
import { useCanvas } from "../../store/canvas"
import { moveWaypoint, removeWaypoint, waypointPath } from "./waypoints"
import type { CanvasEdge, Waypoint } from "./edges"

export function WaypointEdge({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  markerEnd,
  style,
  label,
  data,
}: EdgeProps<CanvasEdge>) {
  const rf = useReactFlow()
  const showPins = useCanvas((s) => s.selectedEdge === id)
  const waypoints = data?.waypoints ?? []
  const stroke = style?.stroke

  const src: Waypoint = { x: sourceX, y: sourceY }
  const tgt: Waypoint = { x: targetX, y: targetY }
  const path = waypointPath(src, sourcePosition, tgt, targetPosition, waypoints, data?.routing ?? "curved")
  const mid = waypoints[Math.floor(waypoints.length / 2)] ?? {
    x: (sourceX + targetX) / 2,
    y: (sourceY + targetY) / 2,
  }

  const onGrab = () => useCanvas.getState().commit()
  const onDrag = (index: number, client: { x: number; y: number }) => {
    const p = rf.screenToFlowPosition(client)
    const store = useCanvas.getState()
    const edges = store.edges.map((edge) =>
      edge.id === id
        ? { ...edge, data: { ...(edge.data ?? {}), waypoints: moveWaypoint(edge.data?.waypoints ?? [], index, { x: p.x, y: p.y }) } }
        : edge,
    )
    store.setGraph(store.nodes, edges)
  }
  const onRemove = (index: number) => useCanvas.getState().updateEdge(id, { waypoints: removeWaypoint(waypoints, index) })

  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        {label && (
          <div
            className="nodrag nopan"
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)`,
              background: "var(--surface-2)",
              color: "var(--text)",
              fontSize: "var(--fz-xs)",
              padding: "0 var(--sp-1)",
              borderRadius: "var(--radius-sm)",
              pointerEvents: "none",
            }}
          >
            {label}
          </div>
        )}
        {showPins &&
          waypoints.map((w, i) => (
            <div
              key={i}
              className="edge-pin nodrag nopan"
              style={{
                transform: `translate(-50%, -50%) translate(${w.x}px, ${w.y}px)`,
                background: stroke,
                boxShadow: stroke ? `0 0 0 1px ${stroke}` : undefined,
              }}
              title="drag to move, double-click to remove"
              onPointerDown={(e) => {
                e.stopPropagation()
                e.currentTarget.setPointerCapture(e.pointerId)
                onGrab()
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) onDrag(i, { x: e.clientX, y: e.clientY })
              }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                onRemove(i)
              }}
            />
          ))}
      </EdgeLabelRenderer>
    </>
  )
}
