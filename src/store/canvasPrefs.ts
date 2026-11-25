import { create } from "zustand"
import type { EdgeRouting, EdgeKind } from "../features/canvas/edges"

const GLOBAL_KEY = "rs.edgeRouting"
const KIND_KEY = "rs.edgeRoutingByKind"
const ROUTINGS: EdgeRouting[] = ["curved", "straight", "bent", "microchip"]
const isRouting = (v: string): v is EdgeRouting => ROUTINGS.some((r) => r === v)

function storedGlobal(): EdgeRouting {
  try {
    const v = localStorage.getItem(GLOBAL_KEY)
    if (v && isRouting(v)) return v
  } catch {}
  return "curved"
}

function storedByKind(): Partial<Record<EdgeKind, EdgeRouting>> {
  try {
    const v = localStorage.getItem(KIND_KEY)
    if (v) return JSON.parse(v)
  } catch {}
  return {}
}

interface CanvasPrefs {
  edgeRouting: EdgeRouting
  edgeRoutingByKind: Partial<Record<EdgeKind, EdgeRouting>>
  setEdgeRouting: (r: EdgeRouting) => void
  setEdgeRoutingForKind: (k: EdgeKind, r: EdgeRouting | "") => void
}

export const useCanvasPrefs = create<CanvasPrefs>((set, get) => ({
  edgeRouting: storedGlobal(),
  edgeRoutingByKind: storedByKind(),
  setEdgeRouting: (r) => {
    try { localStorage.setItem(GLOBAL_KEY, r) } catch {}
    set({ edgeRouting: r })
  },
  setEdgeRoutingForKind: (k, r) => {
    const next = { ...get().edgeRoutingByKind }
    if (r === "") delete next[k]
    else next[k] = r
    try { localStorage.setItem(KIND_KEY, JSON.stringify(next)) } catch {}
    set({ edgeRoutingByKind: next })
  },
}))
