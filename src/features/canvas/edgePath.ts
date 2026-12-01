import type { Waypoint } from "./edges"

const SVG_NS = "http://www.w3.org/2000/svg"
// The number of points sampled along a path for nearest-point search when dragging labels
const SAMPLES = 100

export interface PathSampler {
  length: number
  pointAt: (t: number) => Waypoint
  nearestT: (p: Waypoint) => number
}

export function makePathSampler(d: string): PathSampler {
  const el = document.createElementNS(SVG_NS, "path")
  el.setAttribute("d", d)
  let length = 0
  try {
    length = el.getTotalLength()
  } catch {
    length = 0
  }

  const pointAt = (t: number): Waypoint => {
    if (length === 0) return { x: 0, y: 0 }
    const clamped = Math.max(0, Math.min(1, t))
    const pt = el.getPointAtLength(clamped * length)
    return { x: pt.x, y: pt.y }
  }

  let samples: Waypoint[] | null = null
  const nearestT = (p: Waypoint): number => {
    if (length === 0) return 0.5
    if (!samples) {
      const arr: Waypoint[] = []
      for (let i = 0; i <= SAMPLES; i++) {
        const pt = el.getPointAtLength((i / SAMPLES) * length)
        arr.push({ x: pt.x, y: pt.y })
      }
      samples = arr
    }
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i]
      if (!s) continue
      const dist = (s.x - p.x) ** 2 + (s.y - p.y) ** 2
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    }
    return best / SAMPLES
  }

  return { length, pointAt, nearestT }
}
