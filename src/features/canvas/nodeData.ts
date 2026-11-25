import type { Node } from "@xyflow/react"
import type { Role } from "../../lib/template"
import type { DotMeta } from "./dots"
import type { FieldValues } from "./nodeFields"
import {
  isMachineType,
  machineTypeDef,
  type MachineType,
  type NodeType,
  type OperatingSystem,
} from "./nodeTypes"

export const HOST_STATUSES = ["unscanned", "enumerated", "foothold", "user", "root"] as const
export type HostStatus = (typeof HOST_STATUSES)[number]
export const DEFAULT_STATUS: HostStatus = "unscanned"

export const STATUS_COLOR: Record<HostStatus, string> = {
  unscanned: "var(--status-unscanned)",
  enumerated: "var(--status-enumerated)",
  foothold: "var(--status-foothold)",
  user: "var(--status-user)",
  root: "var(--status-root)",
}

export type Port = {
  port: string
  service: string
}

// Type aliases rather than interfaces needs to satisfy React Flow's Record<string, unknown> data bound
export type CommonNodeData = {
  label: string
  color?: string
  note?: string
  noteShown?: boolean
  dots?: Record<string, DotMeta>
}

export type MachineData = CommonNodeData & {
  type: MachineType
  status: HostStatus
  role?: Role
  ip?: string
  hostname?: string
  os?: OperatingSystem
  domain?: string
  user?: string
  pass?: string
  hash?: string
  ports?: Port[]
  checklist?: Record<string, boolean>
  fields?: FieldValues
}

export type GroupData = CommonNodeData & { type: "group" }
export type TextData = CommonNodeData & { type: "note" | "command"; text: string }
export type ImageData = CommonNodeData & { type: "image"; image: string }

export type NodeData = MachineData | GroupData | TextData | ImageData
export type MachinePatch = Partial<Omit<MachineData, "type">>

export type CanvasNode = Node<NodeData>
export type MachineNode = Node<MachineData>

export function isMachineData(data: NodeData): data is MachineData {
  return isMachineType(data.type)
}

export function isMachineNode(node: CanvasNode): node is MachineNode {
  return isMachineData(node.data)
}

export function isGroupNode(node: CanvasNode): boolean {
  return node.data.type === "group"
}

// A machine being worked counts as a host on the dashboard, report and status bar
export function isHostNode(node: CanvasNode): node is MachineNode {
  return isMachineNode(node) && machineTypeDef(node.data.type).sections.includes("progress")
}

export function isAccessMilestone(status: HostStatus): boolean {
  return status === "user" || status === "root"
}

export function isAddressedHost(node: CanvasNode): node is MachineNode {
  return isHostNode(node) && !!(node.data.ip || node.data.hostname)
}

export function hostDisplayName(data: MachineData): string {
  return data.hostname || data.ip || data.label
}

export function newNodeData(type: Exclude<NodeType, "image">, label: string): NodeData {
  if (isMachineType(type)) {
    return { type, label, status: DEFAULT_STATUS, os: machineTypeDef(type).defaultOs }
  }
  if (type === "group") return { type, label }
  return { type, label, text: "" }
}
