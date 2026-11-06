import { create } from "zustand"
import { api } from "../lib/api"
import { HostData, HostNode, RedEdge } from "../features/canvas/types"
import type { Context, NodeVars, Role } from "../lib/template"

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
  select: (id: string | null) => void
  selectEdge: (id: string | null) => void
  undo: () => void
  redo: () => void
  persist: () => void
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
    const data = await api.readCanvas(caseName)
    set({
      caseName,
      nodes: data?.nodes ?? [],
      edges: data?.edges ?? [],
      selected: null,
      selectedEdge: null,
      past: [],
      future: [],
    })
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
    set({ nodes: [...get().nodes, node], selected: node.id })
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
    if (role) roles[role as Role] = nodeToVars(n.data)
  }
  return roles
}

export function contextFrom(
  nodes: HostNode[],
  inputs: Record<string, string>,
  vars: Record<string, string>,
  settings: { lhost? :string; lport?: string }
): Context {
  return { inputs, roles: buildRoleMap(nodes), vars, settings }
}
