import type { Edge } from "@xyflow/react"

export const EDGE_KINDS = ["network", "pivot", "tunnel"] as const
export const EDGE_STYLES = ["solid", "dashed", "dotted"] as const
export const EDGE_ROUTINGS = ["curved", "straight", "bent", "microchip"] as const
export const TUNNEL_TOOLS = ["ssh", "chisel", "ligolo-ng", "socat", "plink", "netsh", "sshuttle"] as const
export const TUNNEL_DIRECTIONS = ["local", "remote", "dynamic", "remote-dynamic", "reverse-dynamic"] as const

export type EdgeKind = (typeof EDGE_KINDS)[number]
export type EdgeStyle = (typeof EDGE_STYLES)[number]
export type EdgeRouting = (typeof EDGE_ROUTINGS)[number]

export type Waypoint = { x: number; y: number }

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
  waypoints?: Waypoint[]
  // Position of the label along the edge, 0 (source) to 1 (target)
  labelT?: number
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
