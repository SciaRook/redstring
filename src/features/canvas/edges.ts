import type { Edge } from "@xyflow/react"

export type EdgeKind = "network" | "pivot" | "tunnel"
export type EdgeStyle = "solid" | "dashed" | "dotted"
export type EdgeRouting = "curved" | "straight" | "bent" | "microchip"

export type EdgeData = {
  label?: string
  kind?: EdgeKind
  style?: EdgeStyle
  routing?: EdgeRouting
  color?: string
  tool?: string
  tunnelKind?: string
  listen?: string
  dest?: string
  active?: boolean
}

export type CanvasEdge = Edge<EdgeData>

export const EDGE_PATH_TYPE: Record<EdgeRouting, string> = {
  curved: "default",
  straight: "straight",
  bent: "step",
  microchip: "microchip",
}

// An edge's own routing wins, then the per-kind preference, then the global one
export function resolveRouting(
  data: EdgeData,
  globalDefault: EdgeRouting,
  byKind: Partial<Record<EdgeKind, EdgeRouting>>,
): EdgeRouting {
  if (data.routing) return data.routing
  return byKind[data.kind ?? "network"] ?? globalDefault
}
