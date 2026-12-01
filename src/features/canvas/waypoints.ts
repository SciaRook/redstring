import { Position } from "@xyflow/react"
import type { EdgeRouting, Waypoint } from "./edges"

// How far the path runs straight out of a dot before it starts routing, to make connections more visible
const STUB = 24
// Length of the 45 degree corner cut on the microchip routing
const CHAMFER = 12

function distanceToSegment(a: Waypoint, b: Waypoint, p: Waypoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  if (lengthSq === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

// Drop the new pin into the leg it lands nearest to
export function insertWaypoint(src: Waypoint, tgt: Waypoint, waypoints: Waypoint[], p: Waypoint): Waypoint[] {
  const chain = [src, ...waypoints, tgt]
  let bestLeg = 0
  let bestDistance = Infinity
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i]
    const b = chain[i + 1]
    if (!a || !b) continue
    const d = distanceToSegment(a, b, p)
    if (d < bestDistance) {
      bestDistance = d
      bestLeg = i
    }
  }
  const next = [...waypoints]
  next.splice(bestLeg, 0, p)
  return next
}

export function moveWaypoint(waypoints: Waypoint[], index: number, p: Waypoint): Waypoint[] {
  return waypoints.map((w, i) => (i === index ? p : w))
}

export function removeWaypoint(waypoints: Waypoint[], index: number): Waypoint[] {
  return waypoints.filter((_, i) => i !== index)
}

function stubOffset(position: Position): Waypoint {
  if (position === Position.Left) return { x: -STUB, y: 0 }
  if (position === Position.Right) return { x: STUB, y: 0 }
  if (position === Position.Top) return { x: 0, y: -STUB }
  return { x: 0, y: STUB }
}

function polyline(points: Waypoint[]): string {
  const first = points[0]
  if (!first) return ""
  return [`M ${first.x},${first.y}`, ...points.slice(1).map((p) => `L ${p.x},${p.y}`)].join(" ")
}

// Catmull-Rom spline through the points emitted as cubic Beziers
function splineThrough(points: Waypoint[]): string {
  const first = points[0]
  if (!first) return ""
  const out = [`M ${first.x},${first.y}`]
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]
    const p2 = points[i + 1]
    if (!p1 || !p2) continue
    const p0 = points[i - 1] ?? p1
    const p3 = points[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    out.push(`C ${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`)
  }
  return out.join(" ")
}

// Insert a right-angle elbow between each pair, turning along the dominant axis first
function orthogonalPoints(points: Waypoint[]): Waypoint[] {
  const out: Waypoint[] = []
  let prev: Waypoint | undefined
  for (const p of points) {
    if (!prev) {
      out.push(p)
      prev = p
      continue
    }
    const elbow = Math.abs(p.x - prev.x) >= Math.abs(p.y - prev.y) ? { x: p.x, y: prev.y } : { x: prev.x, y: p.y }
    const degenerate = (elbow.x === prev.x && elbow.y === prev.y) || (elbow.x === p.x && elbow.y === p.y)
    if (!degenerate) out.push(elbow)
    out.push(p)
    prev = p
  }
  return out
}

// Replace each 90 degree corner of a polyline with a 45 degree chamfer
export function chamferPath(points: Waypoint[]): string {
  const first = points[0]
  if (!first) return ""
  const out = [`M ${first.x},${first.y}`]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]
    const p = points[i]
    const b = points[i + 1]
    if (!a || !p || !b) continue
    const inLen = Math.hypot(p.x - a.x, p.y - a.y)
    const outLen = Math.hypot(b.x - p.x, b.y - p.y)
    const c = Math.min(CHAMFER, inLen / 2, outLen / 2)
    if (c < 0.5) {
      out.push(`L ${p.x},${p.y}`)
      continue
    }
    out.push(
      `L ${p.x - ((p.x - a.x) / inLen) * c},${p.y - ((p.y - a.y) / inLen) * c}`,
      `L ${p.x + ((b.x - p.x) / outLen) * c},${p.y + ((b.y - p.y) / outLen) * c}`,
    )
  }
  const last = points[points.length - 1]
  if (last) out.push(`L ${last.x},${last.y}`)
  return out.join(" ")
}

// Stub out of the source dot, thread the pins, stub into the target dot, in the chosen routing style
export function waypointPath(
  src: Waypoint,
  srcPos: Position,
  tgt: Waypoint,
  tgtPos: Position,
  waypoints: Waypoint[],
  routing: EdgeRouting,
): string {
  const so = stubOffset(srcPos)
  const to = stubOffset(tgtPos)
  const srcStub = { x: src.x + so.x, y: src.y + so.y }
  const tgtStub = { x: tgt.x + to.x, y: tgt.y + to.y }
  const chain = [src, srcStub, ...waypoints, tgtStub, tgt]
  if (routing === "straight") return polyline(chain)
  if (routing === "bent") return polyline(orthogonalPoints(chain))
  if (routing === "microchip") return chamferPath(orthogonalPoints(chain))
  return splineThrough(chain)
}
