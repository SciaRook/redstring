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
  | "switch"
  | "vpn"
  | "proxy"
  | "cloud"
  | "wifi"
  | "fileshare"
  | "mail"
  | "adcs"
  | "user"
  | "container"
  | "k8s"
  | "esxi"
  | "image"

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
  noteShown?: boolean
  text?: string
  image?: string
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

export type NodeCategory = "endpoint" | "infrastructure" | "service" | "identity" | "structure"

// Which React Flow node view renders a type
export type NodeView = "host" | "group" | "note" | "command" | "image"

// Icon keys resolved to lucide components
export const NODE_ICONS = [
  "terminal",
  "monitor",
  "server",
  "crown",
  "globe",
  "database",
  "shield",
  "network",
  "box",
  "sticky-note",
  "square-terminal",
  "waypoints",
  "lock",
  "milestone",
  "cloud",
  "wifi",
  "folder-tree",
  "mail",
  "file-key",
  "users",
  "container",
  "ship-wheel",
  "layers",
  "image",
] as const
export type NodeIcon = (typeof NODE_ICONS)[number]

export interface NodeTypeDef {
  type: HostType
  label: string
  icon: NodeIcon
  category: NodeCategory
  view: NodeView
  os?: string
}

export const NODE_TYPES: NodeTypeDef[] = [
  { type: "attacker", label: "Attacker", icon: "terminal", category: "endpoint", view: "host", os: "linux" },
  { type: "windows", label: "Windows", icon: "monitor", category: "endpoint", view: "host", os: "windows" },
  { type: "linux", label: "Linux", icon: "server", category: "endpoint", view: "host", os: "linux" },
  { type: "dc", label: "Domain Controller", icon: "crown", category: "identity", view: "host", os: "windows" },
  { type: "web", label: "Web App", icon: "globe", category: "service", view: "host" },
  { type: "db", label: "Database", icon: "database", category: "service", view: "host" },
  { type: "firewall", label: "Firewall", icon: "shield", category: "infrastructure", view: "host" },
  { type: "router", label: "Router", icon: "network", category: "infrastructure", view: "host" },
  { type: "generic", label: "Host", icon: "box", category: "infrastructure", view: "host" },
  { type: "group", label: "Subnet", icon: "box", category: "structure", view: "group" },
  { type: "note", label: "Note", icon: "sticky-note", category: "structure", view: "note" },
  { type: "command", label: "Command", icon: "square-terminal", category: "structure", view: "command" },
  { type: "image", label: "Image", icon: "image", category: "structure", view: "image" },
  { type: "switch", label: "Switch", icon: "waypoints", category: "infrastructure", view: "host" },
  { type: "vpn", label: "VPN", icon: "lock", category: "infrastructure", view: "host" },
  { type: "proxy", label: "Proxy / Jump", icon: "milestone", category: "infrastructure", view: "host" },
  { type: "cloud", label: "Cloud Resource", icon: "cloud", category: "infrastructure", view: "host" },
  { type: "wifi", label: "Wireless AP", icon: "wifi", category: "infrastructure", view: "host" },
  { type: "fileshare", label: "File Share", icon: "folder-tree", category: "service", view: "host" },
  { type: "mail", label: "Mail Server", icon: "mail", category: "service", view: "host" },
  { type: "adcs", label: "AD Certificate Services", icon: "file-key", category: "identity", view: "host", os: "windows" },
  { type: "user", label: "Domain User", icon: "users", category: "identity", view: "host" },
  { type: "container", label: "Container", icon: "container", category: "service", view: "host", os: "linux" },
  { type: "k8s", label: "Kubernetes", icon: "ship-wheel", category: "infrastructure", view: "host", os: "linux" },
  { type: "esxi", label: "ESXi Host", icon: "layers", category: "infrastructure", view: "host" },
]

const BY_TYPE = Object.fromEntries(NODE_TYPES.map((d) => [d.type, d])) as Record<HostType, NodeTypeDef>

export function nodeTypeDef(type: HostType): NodeTypeDef {
  return BY_TYPE[type] ?? BY_TYPE.generic
}

export const TYPE_LABEL = Object.fromEntries(
  NODE_TYPES.map((d) => [d.type, d.label]),
) as Record<HostType, string>

export function defaultOs(type: HostType): string {
  return nodeTypeDef(type).os ?? ""
}

// Node types that are not a real machine: structure, annotations and images.
const NON_HOST_TYPES: HostType[] = ["note", "command", "group", "attacker", "image"]

// A machine the operator works against, as counted on the dashboard, report and status bar.
export function isHostNode(node: HostNode): boolean {
  return !NON_HOST_TYPES.includes(node.data.type)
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

  const parent = newParent ? byId[newParent] : undefined
  const newPos = parent
    ? { x: abs.x - parent.position.x, y: abs.y - parent.position.y }
    : abs
  return nodes.map((n) => (n.id === draggedId ? { ...n, parentId: newParent, position: newPos } : n))
}
