import type { LucideIcon } from "lucide-react"
import {
  Box,
  Cloud,
  Container,
  Crown,
  Database,
  FileKey,
  FolderTree,
  Globe,
  Image,
  Layers,
  Lock,
  Mail,
  Milestone,
  Monitor,
  Network,
  Server,
  Shield,
  ShipWheel,
  SquareTerminal,
  StickyNote,
  Terminal,
  Users,
  Waypoints,
  Wifi,
} from "lucide-react"

export const MACHINE_TYPES = [
  "attacker",
  "windows",
  "linux",
  "dc",
  "web",
  "db",
  "firewall",
  "router",
  "generic",
  "switch",
  "vpn",
  "proxy",
  "cloud",
  "wifi",
  "fileshare",
  "mail",
  "adcs",
  "user",
  "container",
  "k8s",
  "esxi",
] as const

export const STRUCTURE_TYPES = ["group", "note", "command", "image"] as const

export type MachineType = (typeof MACHINE_TYPES)[number]
export type StructureType = (typeof STRUCTURE_TYPES)[number]
export type NodeType = MachineType | StructureType

// Node library order goes: machines first, then the structure items
export const NODE_TYPES: readonly NodeType[] = [...MACHINE_TYPES, ...STRUCTURE_TYPES]

export const NODE_CATEGORIES = ["endpoint", "infrastructure", "service", "identity", "structure"] as const
export type NodeCategory = (typeof NODE_CATEGORIES)[number]

export const OPERATING_SYSTEMS = ["windows", "linux"] as const
export type OperatingSystem = (typeof OPERATING_SYSTEMS)[number]

// The inspector renders these in a fixed order. A type only picks which apply
export type MachineSection = "address" | "system" | "domain" | "progress" | "role" | "credentials" | "ports"

interface MachineTypeDef {
  icon: LucideIcon
  category: Exclude<NodeCategory, "structure">
  sections: readonly MachineSection[]
  defaultOs?: OperatingSystem
}

const SERVER: readonly MachineSection[] = ["address", "system", "domain", "progress", "role", "credentials", "ports"]
// Not domain joined and no Windows/Linux choice to make
const APPLIANCE: readonly MachineSection[] = ["address", "progress", "role", "credentials", "ports"]
const WORKLOAD: readonly MachineSection[] = ["address", "system", "progress", "role", "credentials", "ports"]
// The operator's own box is never a target and doesn't need to track progress
const OPERATOR: readonly MachineSection[] = ["address", "system", "role"]
const ACCOUNT: readonly MachineSection[] = ["domain", "progress", "credentials"]

const MACHINE_TYPE_DEFS: Record<MachineType, MachineTypeDef> = {
  attacker: { icon: Terminal, category: "endpoint", sections: OPERATOR, defaultOs: "linux" },
  windows: { icon: Monitor, category: "endpoint", sections: SERVER, defaultOs: "windows" },
  linux: { icon: Server, category: "endpoint", sections: SERVER, defaultOs: "linux" },
  dc: { icon: Crown, category: "identity", sections: SERVER, defaultOs: "windows" },
  web: { icon: Globe, category: "service", sections: SERVER },
  db: { icon: Database, category: "service", sections: SERVER },
  firewall: { icon: Shield, category: "infrastructure", sections: APPLIANCE },
  router: { icon: Network, category: "infrastructure", sections: APPLIANCE },
  generic: { icon: Box, category: "infrastructure", sections: SERVER },
  switch: { icon: Waypoints, category: "infrastructure", sections: APPLIANCE },
  vpn: { icon: Lock, category: "infrastructure", sections: APPLIANCE },
  proxy: { icon: Milestone, category: "infrastructure", sections: SERVER },
  cloud: { icon: Cloud, category: "infrastructure", sections: APPLIANCE },
  wifi: { icon: Wifi, category: "infrastructure", sections: APPLIANCE },
  fileshare: { icon: FolderTree, category: "service", sections: SERVER },
  mail: { icon: Mail, category: "service", sections: SERVER },
  adcs: { icon: FileKey, category: "identity", sections: SERVER, defaultOs: "windows" },
  user: { icon: Users, category: "identity", sections: ACCOUNT },
  container: { icon: Container, category: "service", sections: WORKLOAD, defaultOs: "linux" },
  k8s: { icon: ShipWheel, category: "infrastructure", sections: WORKLOAD, defaultOs: "linux" },
  esxi: { icon: Layers, category: "infrastructure", sections: APPLIANCE },
}

const STRUCTURE_ICONS: Record<StructureType, LucideIcon> = {
  group: Box,
  note: StickyNote,
  command: SquareTerminal,
  image: Image,
}

export function isMachineType(type: NodeType): type is MachineType {
  return MACHINE_TYPES.some((machine) => machine === type)
}

export function isNodeType(value: string): value is NodeType {
  return NODE_TYPES.some((type) => type === value)
}

export function machineTypeDef(type: MachineType): MachineTypeDef {
  return MACHINE_TYPE_DEFS[type]
}

export function nodeIcon(type: NodeType): LucideIcon {
  return isMachineType(type) ? MACHINE_TYPE_DEFS[type].icon : STRUCTURE_ICONS[type]
}

export function nodeCategory(type: NodeType): NodeCategory {
  return isMachineType(type) ? MACHINE_TYPE_DEFS[type].category : "structure"
}

// The React Flow view that renders a type. Every machine shares the host view
export function nodeView(type: NodeType): "host" | StructureType {
  return isMachineType(type) ? "host" : type
}

export function parseOperatingSystem(value: string): OperatingSystem | undefined {
  return OPERATING_SYSTEMS.find((os) => os === value)
}
