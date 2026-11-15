import type { Node, Edge } from "@xyflow/react"
import type { Role } from "../../lib/template"

export type HostType = 
  | "attacker"
  | "windows"
  | "linux"
  | "dc"
  | "web"
  | "db"
  | "firewall"
  | "router"
  | "generic"
  | "group"
  | "note"
  | "command"

export type Status = "unscanned" | "enumerated" | "foothold" | "user" | "root"

export interface Port {
  port: string
  service: string
}

export interface HostData {
  label: string
  type: HostType
  role?: Role | ""
  ip?: string
  hostname?: string
  os?: string
  domain?: string
  user?: string
  pass?: string
  hash?: string
  lport?: string
  status?: Status
  ports?: Port[]
  dots?: Record<string, DotMeta>
  color?: string
  note?: string
  text?: string
  checklist?: Record<string, boolean>
  [k: string]: unknown
}

export type HostNode = Node<HostData>

export type EdgeKind = "network" | "pivot" | "tunnel"
export type EdgeStyle = "solid" | "dashed" | "dotted"
export type EdgeRouting = "curved" | "straight" | "bent" | "microchip"

export interface EdgeData {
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
  [k: string]: unknown
}

export const EDGE_PATH_TYPE: Record<EdgeRouting, string> = {
  curved: "default",
  straight: "straight",
  bent: "step",
  microchip: "microchip",
}

export function resolveRouting(
  data: EdgeData,
  globalDefault: EdgeRouting,
  byKind: Partial<Record<EdgeKind, EdgeRouting>>,
): EdgeRouting {
  if (data.routing) return data.routing
  return byKind[data.kind ?? "network"] ?? globalDefault
}

export function dotsForSide(used: string[], side: "l" | "r"): string[] {
  let max = -1
  for (const h of used) if (h[0] === side) max = Math.max(max, Number(h.slice(1)) || 0)
  return Array.from({ length: max + 2 }, (_, i) => `${side}${i}`)
}

export function sideContiguous(
  edges: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }[],
  nodeId: string,
  side: "l" | "r",
): boolean {
  const idx: number[] = []
  for (const e of edges) {
    if (e.source === nodeId && e.sourceHandle && e.sourceHandle[0] === side) idx.push(Number(e.sourceHandle.slice(1)))
    if (e.target === nodeId && e.targetHandle && e.targetHandle[0] === side) idx.push(Number(e.targetHandle.slice(1)))
  }
  const uniq = [...new Set(idx)].sort((a, b) => a - b)
  return uniq.every((v, i) => v === i)
}

export interface DotMeta {
  iface?: string
  dir?: "in" | "out"
}

export function nextDir(cur?: "in" | "out"): "in" | "out" | undefined {
  return cur === undefined ? "out" : cur === "out" ? "in" : undefined
}

export type RedEdge = Edge<EdgeData>

export const STATUS_COLOR: Record<Status, string> = {
  unscanned: "var(--status-unscanned)",
  enumerated: "var(--status-enumerated)",
  foothold: "var(--status-foothold)",
  user: "var(--status-user)",
  root: "var(--status-root)",
}

export const TYPE_LABEL: Record<HostType, string> = {
  attacker: "Attacker",
  windows: "Windows",
  linux: "Linux",
  dc: "Domain Controller",
  web: "Web App",
  db: "Database",
  firewall: "Firewall",
  router: "Router",
  generic: "Host",
  group: "Subnet",
  note: "Note",
  command: "Command",
}

export function defaultOs(type: HostType): string {
  if (type === "windows" || type === "dc") return "windows"
  if (type === "linux" || type === "attacker") return "linux"
  return ""
}

function nodeSize(n: HostNode): { w: number; h: number } {
  const sw = typeof n.style?.width === "number" ? n.style.width : 0
  const sh = typeof n.style?.height === "number" ? n.style.height : 0
  return { w: n.measured?.width ?? sw, h: n.measured?.height ?? sh }
}

function absPos(n: HostNode, byId: Record<string, HostNode>): { x: number; y: number } {
  const p = n.parentId ? byId[n.parentId] : undefined
  return p ? { x: p.position.x + n.position.x, y: p.position.y + n.position.y } : { x: n.position.x, y: n.position.y }
}

// Decide the dragged node's parent from its center
export function reparent(nodes: HostNode[], draggedId: string): HostNode[] {
  const byId: Record<string, HostNode> = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const node = byId[draggedId]
  if (!node || node.data.type === "group") return nodes

  const abs = absPos(node, byId)
  const sz = nodeSize(node)
  const cx = abs.x + sz.w / 2
  const cy = abs.y + sz.h / 2

  let target: HostNode | undefined
  let targetArea = Infinity
  for (const g of nodes) {
    if (g.data.type !== "group" || g.id === draggedId) continue
    const gs = nodeSize(g)
    const inside = cx >= g.position.x && cx <= g.position.x + gs.w && cy >= g.position.y && cy <= g.position.y + gs.h
    const area = gs.w * gs.h
    if (inside && area < targetArea) {
      target = g
      targetArea = area
    }
  }

  const newParent = target?.id
  if ((newParent ?? undefined) === (node.parentId ?? undefined)) return nodes

  const newPos = newParent
    ? { x: abs.x - byId[newParent].position.x, y: abs.y - byId[newParent].position.y }
    : abs
  return nodes.map((n) => (n.id === draggedId ? { ...n, parentId: newParent, position: newPos } : n))
}
