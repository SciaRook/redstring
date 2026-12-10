import { create } from "zustand"
import { api, ScanHost } from "../lib/api"
import { errorMessage } from "../lib/errors"
import { clearSaveFailure, recordSaveFailure } from "../lib/caseData/saveFailures"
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
import { machineTypeDef, parseOperatingSystem, type MachineType, type OperatingSystem } from "../features/canvas/nodeTypes"
import type { CanvasEdge, EdgeData } from "../features/canvas/edges"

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

  load: (caseName: string) => Promise<string | null>
  setGraph: (nodes: CanvasNode[], edges: CanvasEdge[], record?: boolean) => void
  commit: () => void
  updateNode: (id: string, patch: Partial<CommonNodeData>) => void
  updateMachine: (id: string, patch: MachinePatch) => void
  setMachineType: (id: string, type: MachineType) => void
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
    const result = await api.readCanvas(caseName)
    if (get().caseName !== caseName) return null
    if (result.status === "error") {
      // Make sure no autosave replaces the file that failed to load by releasing the case
      set({ caseName: "" })
      return errorMessage(result.error)
    }
    const data = result.data as { nodes?: CanvasNode[]; edges?: CanvasEdge[] } | null
    set({ nodes: data?.nodes ?? [], edges: data?.edges ?? [] })
    return null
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

  setMachineType: (id, type) => {
    get().commit()
    set({
      nodes: get().nodes.map((n) => {
        if (n.id !== id || !isMachineNode(n)) return n
        const os = n.data.os ?? machineTypeDef(type).defaultOs
        return { ...n, data: { ...n.data, type, os } }
      }),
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
      void api.writeCanvas(caseName, { nodes, edges }).then((result) => {
        if (result.status === "ok") clearSaveFailure(caseName, "canvas")
        else recordSaveFailure({ caseName, part: "canvas", message: errorMessage(result.error) })
      })
    }, 700)
  },
}))
