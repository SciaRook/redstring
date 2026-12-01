import { BaseEdge, EdgeProps, Position } from "@xyflow/react"
import { chamferPath } from "./waypoints"
import { EdgeLabel } from "./EdgeLabel"
import type { CanvasEdge, Waypoint } from "./edges"

// Orthogonal waypoints split at the midpoint
function waypoints(sx: number, sy: number, tx: number, ty: number, sp: Position): Waypoint[] {
  if (sp === Position.Left || sp === Position.Right) {
    const mx = (sx + tx) / 2
    return [{ x: sx, y: sy }, { x: mx, y: sy }, { x: mx, y: ty }, { x: tx, y: ty }]
  }
  const my = (sy + ty) / 2
  return [{ x: sx, y: sy }, { x: sx, y: my }, { x: tx, y: my }, { x: tx, y: ty }]
}

export function MicrochipEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, markerEnd, style, label, data }: EdgeProps<CanvasEdge>) {
  const path = chamferPath(waypoints(sourceX, sourceY, targetX, targetY, sourcePosition))
  const midX = (sourceX + targetX) / 2
  const midY = (sourceY + targetY) / 2
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={style} />
      {label && (
        <EdgeLabel id={id} path={path} anchor={{ x: midX, y: midY }} t={data?.labelT}>
          {label}
        </EdgeLabel>
      )}
    </>
  )
}
