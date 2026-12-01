import { BaseEdge, EdgeLabelRenderer, EdgeProps, Position } from "@xyflow/react"
import { chamferPath } from "./waypoints"
import type { Waypoint } from "./edges"

// Orthogonal waypoints split at the midpoint
function waypoints(sx: number, sy: number, tx: number, ty: number, sp: Position): Waypoint[] {
  if (sp === Position.Left || sp === Position.Right) {
    const mx = (sx + tx) / 2
    return [{ x: sx, y: sy }, { x: mx, y: sy }, { x: mx, y: ty }, { x: tx, y: ty }]
  }
  const my = (sy + ty) / 2
  return [{ x: sx, y: sy }, { x: sx, y: my }, { x: tx, y: my }, { x: tx, y: ty }]
}

export function MicrochipEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, markerEnd, style, label }: EdgeProps) {
  const path = chamferPath(waypoints(sourceX, sourceY, targetX, targetY, sourcePosition))
  const midX = (sourceX + targetX) / 2
  const midY = (sourceY + targetY) / 2
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={style} />
      {label && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${midX}px, ${midY}px)`,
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
        </EdgeLabelRenderer>
      )}
    </>
  )
}
