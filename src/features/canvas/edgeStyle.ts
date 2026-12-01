import { cssColor } from "../../lib/theme"
import { EDGE_PATH_TYPE, resolveRouting, type CanvasEdge, type EdgeKind, type EdgeRouting } from "./edges"

interface EdgeStyleOptions {
  showTunnels: boolean
  routing: EdgeRouting
  routingByKind: Partial<Record<EdgeKind, EdgeRouting>>
}

export function styleEdges(edges: CanvasEdge[], opts: EdgeStyleOptions): CanvasEdge[] {
  const tunnelColor = cssColor("--warn", "#d29922")
  const pivotColor = cssColor("--accent", "#e23b3b")
  const defaultColor = cssColor("--muted-2", "#55606e")
  return edges
    .filter((edge) => opts.showTunnels || edge.data?.kind !== "tunnel")
    .map((edge) => {
      const data = edge.data ?? {}
      const tunnel = data.kind === "tunnel"
      const color = data.color || (tunnel ? tunnelColor : data.kind === "pivot" ? pivotColor : defaultColor)
      const dash = data.style === "dashed" ? "6 4" : data.style === "dotted" ? "2 3" : tunnel ? "5 4" : undefined
      const badge = tunnel ? [data.tool, data.listen && `→ ${data.listen}`].filter(Boolean).join(" ") : data.label
      const pinnable = tunnel || (data.waypoints?.length ?? 0) > 0
      const routing = resolveRouting(data, opts.routing, opts.routingByKind)
      return {
        ...edge,
        data: pinnable ? { ...data, routing } : edge.data,
        label: badge,
        animated: tunnel && !!data.active,
        type: pinnable ? "waypoint" : EDGE_PATH_TYPE[routing],
        style: { stroke: color, strokeWidth: tunnel ? 2 : 1.5, strokeDasharray: dash },
        labelStyle: { fill: "var(--text)", fontSize: "var(--fz-xs)" },
        labelBgStyle: { fill: "var(--surface-2)" },
        sourceHandle: edge.sourceHandle ?? "r0",
        targetHandle: edge.targetHandle ?? "l0",
      }
    })
}
