import { create } from "zustand"
import { api, ScanHost } from "../lib/api"
import {
  DEFAULT_STATUS,
  isMachineNode,
  type CanvasNode,
  type CommonNodeData,
  type HostStatus,
  type MachineData,
  type MachineNode,
  type MachinePatch,
  type Port,
} from "../features/canvas/nodeData"
import { parseOperatingSystem, type MachineType, type OperatingSystem } from "../features/canvas/nodeTypes"
import type { CanvasEdge, EdgeData } from "../features/canvas/edges"
import { splitNtlm, type Credential } from "../features/intel/types"
import type { Context, NodeVars, Role, CredVars } from "../lib/template"

interface Snapshot {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
}

interface CanvasStore {
  caseName: string
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  selected: string | null
  selectedEdge: string | null
  past: Snapshot[]
  future: Snapshot[]

  load: (caseName: string) => Promise<void>
  setGraph: (nodes: CanvasNode[], edges: CanvasEdge[], record?: boolean) => void
  commit: () => void
  updateNode: (id: string, patch: Partial<CommonNodeData>) => void
  updateMachine: (id: string, patch: MachinePatch) => void
  updateText: (id: string, text: string) => void
  updateEdge: (id: string, patch: Partial<EdgeData>) => void
  addNode: (node: CanvasNode) => void
  deleteSelected: () => void
  updateSelectedNodes: (patch: Partial<CommonNodeData>) => void
  setSelectedStatus: (status: HostStatus) => void
  deleteSelectedNodes: () => void
  select: (id: string | null) => void
  selectEdge: (id: string | null) => void
  undo: () => void
  redo: () => void
  mergeScan: (hosts: ScanHost[]) => { added: number; updated: number }
  persist: () => void
}

const KERBEROS_PORT = "88"
const SCAN_GRID = { columns: 4, originX: 120, originY: 120, stepX: 220, stepY: 150 }

function machineTypeFor(os: OperatingSystem | undefined, ports: Port[]): MachineType {
  const kerberos = ports.some((p) => p.port === KERBEROS_PORT || p.service.includes("kerberos"))
  if (os === "windows") return kerberos ? "dc" : "windows"
  if (os === "linux") return "linux"
  return "generic"
}

function scannedPorts(host: ScanHost): Port[] {
  return host.ports.map((p) => ({ port: p.port, service: p.version ? `${p.service} ${p.version}`.trim() : p.service }))
}

// Scan data fills gaps but never overwrites what the user already recorded
function mergeScannedHost(existing: MachineData, host: ScanHost): MachineData {
  const byPort = new Map<string, Port>()
  for (const p of existing.ports ?? []) byPort.set(p.port, p)
  for (const p of scannedPorts(host)) byPort.set(p.port, p)
  return {
    ...existing,
    os: existing.os || parseOperatingSystem(host.os),
    hostname: existing.hostname || host.hostname,
    ports: [...byPort.values()].sort((a, b) => Number(a.port) - Number(b.port)),
    status: existing.status === DEFAULT_STATUS ? "enumerated" : existing.status,
  }
}

function scannedNode(host: ScanHost, index: number): MachineNode {
  const ports = scannedPorts(host)
  const os = parseOperatingSystem(host.os)
  return {
    id: `s${Date.now().toString(36)}${index}`,
    type: "host",
    position: {
      x: SCAN_GRID.originX + (index % SCAN_GRID.columns) * SCAN_GRID.stepX,
      y: SCAN_GRID.originY + Math.floor(index / SCAN_GRID.columns) * SCAN_GRID.stepY,
    },
    data: {
      label: host.hostname || host.ip,
      type: machineTypeFor(os, ports),
      ip: host.ip,
      hostname: host.hostname,
      os,
      ports,
      status: "enumerated",
    },
  }
}

let saveTimer: number | undefined

export const useCanvas = create<CanvasStore>((set, get) => ({
  caseName: "",
  nodes: [],
  edges: [],
  selected: null,
  selectedEdge: null,
  past: [],
  future: [],

  load: async (caseName) => {
    // Claim the new case and clear the graph before awaiting an edit during the read
    // This way it never persists to the previous case
    set({ caseName, nodes: [], edges: [], selected: null, selectedEdge: null, past: [], future: [] })
    const data = (await api.readCanvas(caseName)) as { nodes?: CanvasNode[]; edges?: CanvasEdge[] } | null
    if (get().caseName !== caseName) return
    set({ nodes: data?.nodes ?? [], edges: data?.edges ?? [] })
  },

  setGraph: (nodes, edges, record = false) => {
    if (record) get().commit()
    set({ nodes, edges })
    get().persist()
  },

  commit: () => {
    const { nodes, edges, past } = get()
    set({ past: [...past.slice(-50), { nodes, edges }], future: [] })
  },

  updateNode: (id, patch) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
    })
    get().persist()
  },

  updateMachine: (id, patch) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) => (n.id === id && isMachineNode(n) ? { ...n, data: { ...n.data, ...patch } } : n)),
    })
    get().persist()
  },

  updateText: (id, text) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) =>
        n.id === id && (n.data.type === "note" || n.data.type === "command") ? { ...n, data: { ...n.data, text } } : n
      ),
    })
    get().persist()
  },

  updateEdge: (id, patch) => {
    get().commit()
    set({
      edges: get().edges.map((e) => (e.id === id ? { ...e, data: { ...e.data, ...patch } } : e)),
    })
    get().persist()
  },

  addNode: (node) => {
    get().commit()
    // Also auto-select the new node
    const others = get().nodes.map((n) => (n.selected ? { ...n, selected: false } : n))
    set({ nodes: [...others, { ...node, selected: true }], selected: node.id })
    get().persist()
  },

  deleteSelected: () => {
    const { selected, selectedEdge, nodes, edges } = get()
    if (!selected && !selectedEdge) return
    get().commit()
    set({
      nodes: selected ? nodes.filter((n) => n.id !== selected && n.parentId !== selected) : nodes,
      edges: edges.filter(
        (e) => e.id !== selectedEdge && e.source !== selected && e.target !== selected
      ),
      selected: null,
      selectedEdge: null,
    })
    get().persist()
  },

  updateSelectedNodes: (patch) => {
    get().commit()
    set({ nodes: get().nodes.map((n) => (n.selected ? { ...n, data: { ...n.data, ...patch } } : n)) })
    get().persist()
  },

  setSelectedStatus: (status) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) => (n.selected && isMachineNode(n) ? { ...n, data: { ...n.data, status } } : n)),
    })
    get().persist()
  },

  deleteSelectedNodes: () => {
    const ids = new Set(get().nodes.filter((n) => n.selected).map((n) => n.id))
    if (ids.size === 0) return
    get().commit()
    set({
      nodes: get().nodes.filter((n) => !ids.has(n.id) && !(n.parentId != null && ids.has(n.parentId))),
      edges: get().edges.filter((e) => !ids.has(e.source) && !ids.has(e.target)),
      selected: null,
      selectedEdge: null,
    })
    get().persist()
  },

  select: (id) => set({ selected: id, selectedEdge: null }),
  selectEdge: (id) => set({ selectedEdge: id, selected: null }),

  undo: () => {
    const { past, future, nodes, edges } = get()
    const prev = past[past.length - 1]
    if (!prev) return
    set({ past: past.slice(0, -1), future: [{ nodes, edges }, ...future], nodes: prev.nodes, edges: prev.edges })
    get().persist()
  },

  redo: () => {
    const { past, future, nodes, edges } = get()
    const next = future[0]
    if (!next) return
    set({ past: [...past, { nodes, edges }], future: future.slice(1), nodes: next.nodes, edges: next.edges })
    get().persist()
  },

  mergeScan: (hosts) => {
    get().commit()
    const nodes = [...get().nodes]
    let added = 0
    let updated = 0
    for (const host of hosts) {
      const index = nodes.findIndex((n) => isMachineNode(n) && n.data.ip === host.ip)
      const existing = nodes[index]
      if (existing && isMachineNode(existing)) {
        nodes[index] = { ...existing, data: mergeScannedHost(existing.data, host) }
        updated++
      } else {
        nodes.push(scannedNode(host, added))
        added++
      }
    }
    set({ nodes })
    get().persist()
    return { added, updated }
  },

  persist: () => {
    const { caseName, nodes, edges } = get()
    if (!caseName) return
    if (saveTimer) window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      void api.writeCanvas(caseName, { nodes, edges })
    }, 700)
  },
}))

export function nodeToVars(data: MachineData): NodeVars {
  return {
    ip: data.ip,
    hostname: data.hostname,
    user: data.user,
    pass: data.pass,
    hash: data.hash,
    os: data.os,
    domain: data.domain,
  }
}

export function buildRoleMap(nodes: CanvasNode[]): Partial<Record<Role, NodeVars>> {
  const roles: Partial<Record<Role, NodeVars>> = {}
  for (const n of nodes.filter(isMachineNode)) {
    const role = n.data.role
    if (role) roles[role] = nodeToVars(n.data)
  }
  return roles
}

export function buildCredMap(creds: Credential[]): Record<string, CredVars> {
  const map: Record<string, CredVars> = {}
  for (const c of creds) {
    if (!c.username) continue
    const nt = c.type === "hash" ? splitNtlm(c.secret) : {}
    const vars: CredVars = {
      user: c.username,
      secret: c.secret,
      domain: c.domain || undefined,
      type: c.type,
      pass: c.type === "password" ? c.secret : undefined,
      hash: c.type === "hash" ? c.secret : undefined,
      ntlm: nt.ntlm,
      lm: nt.lm,
    }
    const key = c.username.toLowerCase()
    if (!(key in map)) map[key] = vars
    if (c.domain) {
      const dk = `${c.domain.toLowerCase()}\\${key}`
      if (!(dk in map)) map[dk] = vars
    }
  }
  return map
}

export function contextFrom(
  nodes: CanvasNode[],
  inputs: Record<string, string>,
  vars: Record<string, string>,
  settings: { lhost? :string; lport?: string },
  creds: Credential[] = []
): Context {
  return { inputs, roles: buildRoleMap(nodes), vars, settings, creds: buildCredMap(creds) }
}
