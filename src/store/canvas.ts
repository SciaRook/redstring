import { create } from "zustand"
import { api, ScanHost } from "../lib/api"
import { HostData, HostNode, RedEdge, HostType, Port } from "../features/canvas/types"
import { splitNtlm, type Credential } from "../features/intel/types"
import type { Context, NodeVars, Role, CredVars } from "../lib/template"

interface Snapshot {
  nodes: HostNode[]
  edges: RedEdge[]
}

interface CanvasStore {
  caseName: string
  nodes: HostNode[]
  edges: RedEdge[]
  selected: string | null
  selectedEdge: string | null
  past: Snapshot[]
  future: Snapshot[]

  load: (caseName: string) => Promise<void>
  setGraph: (nodes: HostNode[], edges: RedEdge[], record?: boolean) => void
  commit: () => void
  updateNode: (id: string, data: Partial<HostData>) => void
  updateEdge: (id: string, data: Record<string, unknown>) => void
  addNode: (node: HostNode) => void
  deleteSelected: () => void
  updateSelectedNodes: (data: Partial<HostData>) => void
  deleteSelectedNodes: () => void
  select: (id: string | null) => void
  selectEdge: (id: string | null) => void
  undo: () => void
  redo: () => void
  mergeScan: (hosts: ScanHost[]) => { added: number; updated: number }
  persist: () => void
}

function hostTypeFor(os: string, ports: Port[]): HostType {
  if (ports.some((p) => p.port === "88" || p.service.includes("kerberos")) && os === "windows") return "dc"
  if (os === "windows") return "windows"
  if (os === "linux") return "linux"
  return "generic"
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
    // Claim the new case and clear the graph before awaiting
    // An edit during the read never persists to the previous case.
    set({ caseName, nodes: [], edges: [], selected: null, selectedEdge: null, past: [], future: [] })
    const data = (await api.readCanvas(caseName)) as { nodes?: HostNode[]; edges?: RedEdge[] } | null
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

  updateNode: (id, data) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)),
    })
    get().persist()
  },

  updateEdge: (id, data) => {
    get().commit()
    set({
      edges: get().edges.map((e) => (e.id === id ? { ...e, data: { ...(e.data ?? {}), ...data } } : e)),
    })
    get().persist()
  },

  addNode: (node) => {
    get().commit()
    // Select the new node in React Flow too.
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

  updateSelectedNodes: (data) => {
    get().commit()
    set({ nodes: get().nodes.map((n) => (n.selected ? { ...n, data: { ...n.data, ...data } } : n)) })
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
    let col = 0
    for (const h of hosts) {
      const ports: Port[] = h.ports.map((p) => ({ port: p.port, service: p.version ? `${p.service} ${p.version}`.trim() : p.service }))
      const idx = nodes.findIndex((n) => n.data.ip === h.ip)
      const existingNode = idx >= 0 ? nodes[idx] : undefined
      if (existingNode) {
        const existing = existingNode.data
        const byPort = new Map<string, Port>()
        for (const p of existing.ports ?? []) byPort.set(p.port, p)
        for (const p of ports) byPort.set(p.port, p)
        nodes[idx] = {
          ...existingNode,
          data: {
            ...existing,
            os: existing.os || h.os,
            hostname: existing.hostname || h.hostname,
            ports: [...byPort.values()].sort((a, b) => Number(a.port) - Number(b.port)),
            status: existing.status === "unscanned" || !existing.status ? "enumerated" : existing.status,
          },
        }
        updated++
      } else {
        const type = hostTypeFor(h.os, ports)
        nodes.push({
          id: `s${Date.now().toString(36)}${col}`,
          type: "host",
          position: { x: 120 + (col % 4) * 220, y: 120 + Math.floor(col / 4) * 150 },
          data: {
            label: h.hostname || h.ip,
            type,
            ip: h.ip,
            hostname: h.hostname,
            os: h.os,
            ports,
            status: "enumerated",
          },
        })
        added++
        col++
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

export function nodeToVars(data: HostData): NodeVars {
  return {
    ip: data.ip,
    hostname: data.hostname,
    user: data.user,
    pass: data.pass,
    hash: data.hash,
    os: data.os,
    domain: data.domain,
    lport: data.lport,
  }
}

export function buildRoleMap(nodes: HostNode[]): Partial<Record<Role, NodeVars>> {
  const roles: Partial<Record<Role, NodeVars>> = {}
  for (const n of nodes) {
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
  nodes: HostNode[],
  inputs: Record<string, string>,
  vars: Record<string, string>,
  settings: { lhost? :string; lport?: string },
  creds: Credential[] = []
): Context {
  return { inputs, roles: buildRoleMap(nodes), vars, settings, creds: buildCredMap(creds) }
}
