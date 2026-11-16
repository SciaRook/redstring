import { BaseEdge, EdgeLabelRenderer, EdgeProps, Position } from "@xyflow/react"

type Pt = { x: number; y: number }

// Length of the 45 degree corner cut
const CHAMFER = 12

// Orthogonal waypoints split at the midpoint
function waypoints(sx: number, sy: number, tx: number, ty: number, sp: Position): Pt[] {
  if (sp === Position.Left || sp === Position.Right) {
    const mx = (sx + tx) / 2
    return [{ x: sx, y: sy }, { x: mx, y: sy }, { x: mx, y: ty }, { x: tx, y: ty }]
  }
  const my = (sy + ty) / 2
  return [{ x: sx, y: sy }, { x: sx, y: my }, { x: tx, y: my }, { x: tx, y: ty }]
}

// Replace each 90 degree corner with a chamfer
function chamferPath(pts: Pt[]): string {
  const first = pts[0]
  if (!first) return ""
  const out = [`M ${first.x},${first.y}`]
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]
    const p = pts[i]
    const b = pts[i + 1]
    if (!a || !p || !b) continue
    const inLen = Math.hypot(p.x - a.x, p.y - a.y)
    const outLen = Math.hypot(b.x - p.x, b.y - p.y)
    const c = Math.min(CHAMFER, inLen / 2, outLen / 2)
    if (c < 0.5) {
      out.push(`L ${p.x},${p.y}`)
      continue
    }
    const csx = p.x - ((p.x - a.x) / inLen) * c
    const csy = p.y - ((p.y - a.y) / inLen) * c
    const cex = p.x + ((b.x - p.x) / outLen) * c
    const cey = p.y + ((b.y - p.y) / outLen) * c
    out.push(`L ${csx},${csy}`, `L ${cex},${cey}`)
  }
  const last = pts[pts.length - 1]
  if (last) out.push(`L ${last.x},${last.y}`)
  return out.join(" ")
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
