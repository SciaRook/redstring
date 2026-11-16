import { create } from "zustand"
import { api, CaseData, CaseMeta, Settings, RuleSet, ServiceEntry, NameIndex } from "../lib/api"
import { getMethodology } from "../lib/methodologies"
import { isValidKind, type TabKind } from "../lib/viewKinds"
import { errorMessage } from "../lib/errors"
export type { TabKind }

export type BootState =
  | { phase: "loading"; step: "workspace" | "cases" | "openingCase"; caseName?: string }
  | { phase: "ready" }
  | { phase: "error"; message: string }

export interface Tab {
  id: string
  kind: TabKind
  title: string
  path?: string
}

export interface Session {
  tabs: Tab[]
  activeTab: string
  cursors: Record<string, number>
  canvasViewport?: { x: number; y: number; zoom: number }
}

interface AppStore {
  boot: BootState
  settings: Settings | null
  cases: CaseMeta[]
  current: CaseData | null
  tabs: Tab[]
  activeTab: string
  cursors: Record<string, number>
  nameIndex: NameIndex
  rules: RuleSet | null
  serviceMap: ServiceEntry[]
  env: { pandoc: boolean; vaultExists: boolean; casesExists: boolean } | null
  paletteOpen: boolean
  dirty: Set<string>

  init: () => Promise<void>
  saveSettings: (s: Settings) => Promise<void>
  saveMeta: (meta: CaseMeta) => Promise<void>
  refreshCases: () => Promise<void>
  openCase: (name: string) => Promise<void>
  deleteCase: (name: string) => Promise<void>
  deleteAllCases: () => Promise<number>
  closeCase: () => Promise<void>
  openTab: (tab: Tab) => void
  closeTab: (id: string) => void
  setActive: (id: string) => void
  setCursor: (id: string, line: number) => void
  reloadNotes: () => Promise<void>
  markDirty: (id: string, dirty: boolean) => void
  setPalette: (open: boolean) => void
  persistSession: () => void
}

let sessionTimer: number | undefined

export const useApp = create<AppStore>((set, get) => ({
  boot: { phase: "loading", step: "workspace" },
  settings: null,
  cases: [],
  current: null,
  tabs: [],
  activeTab: "",
  cursors: {},
  nameIndex: { files: {}, notes: {} },
  rules: null,
  serviceMap: [],
  env: null,
  paletteOpen: false,
  dirty: new Set(),

  init: async() => {
    const setBoot = (boot: BootState) => set({ boot })
    setBoot({ phase: "loading", step: "workspace" })
    try {
      const [settings, env, nameIndex, rules, serviceMap] = await Promise.all([
        api.getSettings(),
        api.environment(),
        api.nameIndex(),
        api.loadRules(),
        api.serviceMap(),
      ])
      set({ settings, env, nameIndex, rules, serviceMap })
      setBoot({  phase: "loading", step: "cases" })
      await get().refreshCases()
      if (settings.lastCase && get().cases.some((c) => c.name === settings.lastCase)) {
        setBoot({ phase: "loading", step: "openingCase", caseName: settings.lastCase })
        await get().openCase(settings.lastCase)
      }
      setBoot({ phase: "ready" })
    } catch(e) {
      setBoot({ phase: "error", message: errorMessage(e) })
    }
  },

  saveSettings: async(s) => {
    await api.saveSettings(s)
    const [env, nameIndex] = await Promise.all([api.environment(), api.nameIndex()])
    set({ settings: s, env, nameIndex })
    await get().refreshCases()
  },

  saveMeta: async (meta) => {
    await api.saveCaseMeta(meta)
    const cur = get().current
    if (cur) set({ current: { ...cur, meta } })
    await get().refreshCases()
  },

  refreshCases: async () => set({ cases: await api.listCases() }),

  openCase: async (name) => {
    const data = await api.loadCase(name)
    const session = (await api.readSession(name)) as Session | null
    let tabs: Tab[] = session?.tabs ?? []
    const notePaths = new Set(data.notes.map((n) => n.path))
    tabs = tabs.filter((t) => {
      if (!isValidKind(t.kind)) return false
      if (t.kind === "note") return !!t.path && notePaths.has(t.path)
      return true
    })
    if (tabs.length === 0) {
      if (getMethodology(data.meta.kind).dashboardFirst) {
        tabs = [{ id: "dashboard", kind: "dashboard", title: "Dashboard" }]
      } else {
        const overview = data.notes.find((n) => n.name === "00-overview") ?? data.notes[0]
        if (overview) tabs = [{ id: overview.path, kind: "note", title: overview.name, path: overview.path }]
      }
    }
    const sessionTab = session ? tabs.find((t) => t.id === session.activeTab) : undefined
    const active = sessionTab?.id ?? tabs[0]?.id ?? ""
    set({ current: data, tabs, activeTab: active, cursors: session?.cursors ?? {}, dirty: new Set() })
    const s = get().settings
    if (s) await api.saveSettings({ ...s, lastCase: name })
    set({ settings: s ? { ...s, lastCase: name } : s })
  },

  deleteCase: async (name) => {
    await api.deleteCase(name)
    const { current, settings } = get()
    if (current?.meta.name === name) {
      if (sessionTimer) window.clearTimeout(sessionTimer)
      set({ current: null, tabs: [], activeTab: "", cursors: {}, dirty: new Set() })
    }
    if (settings?.lastCase === name) {
      const s = { ...settings, lastCase: "" }
      await api.saveSettings(s)
      set({ settings: s })
    }
    await get().refreshCases()
  },

  deleteAllCases: async () => {
    const n = await api.deleteAllCases()
    const { settings } = get()
    if (sessionTimer) window.clearTimeout(sessionTimer)
    set({ current: null, tabs: [], activeTab: "", cursors: {}, dirty: new Set() })
    if (settings?.lastCase) {
      const s = { ...settings, lastCase: "" }
      await api.saveSettings(s)
      set({ settings: s })
    }
    await get().refreshCases()
    return n
  },

  closeCase: async () => {
    get().persistSession()
    set({ current: null, tabs: [], activeTab: "", cursors: {} })
  },

  openTab: (tab) => {
    const { tabs } = get()
    if (!tabs.some((t) => t.id === tab.id)) set({ tabs: [...tabs, tab] })
    set({ activeTab: tab.id })
    get().persistSession()
  },

  closeTab: (id) => {
    const { tabs, activeTab } = get()
    const next = tabs.filter((t) => t.id !== id)
    const active = activeTab === id ? next[next.length - 1]?.id ?? "" : activeTab
    set({ tabs: next, activeTab: active })
    get().persistSession()
  },

  setActive: (id) => {
    set({activeTab: id })
    get().persistSession()
  },

  setCursor: (id, line) => set({ cursors: { ...get().cursors, [id]: line } }),

  reloadNotes: async () => {
    const { current } = get()
    if (!current) return
    const data = await api.loadCase(current.meta.name)
    const nameIndex = await api.nameIndex()
    set({ current: data, nameIndex })
  },

  markDirty: (id, dirty) => {
    const d = new Set(get().dirty)
    if (dirty) d.add(id)
    else d.delete(id)
    set({ dirty: d })
  },

  setPalette: (open) => set({ paletteOpen: open }),

  persistSession: () => {
    const { current, tabs, activeTab, cursors } = get()
    if (!current) return
    if (sessionTimer) window.clearTimeout(sessionTimer)
    sessionTimer = window.setTimeout(() => {
      const session: Session = { tabs, activeTab, cursors }
      void api.writeSession(current.meta.name, session)
    }, 800)
  },
}))

export function storageBase(vaultRoot: string, dataDir: string): string {
  return dataDir.trim() ? dataDir : vaultRoot
}

export function resolveImage(idx: NameIndex, caseDir: string, storageBase: string, name: string): string | null {
  const base = (name.split("|")[0] ?? "").trim()
  const file = base.split(/[\\/]/).pop()?.toLowerCase() ?? ""
  const caseRel = `${caseDir}/images/${base}`.toLowerCase()
  const rel = idx.files[file]
  if (rel && rel.toLowerCase() === caseRel) return `${storageBase}/${rel}`
  if (rel) return `${storageBase}/${rel}`
  return `${storageBase}/${caseDir}/images/${base}`
}

export function resolveNote(idx: NameIndex, target: string): string | null {
  const t = (target.split(/[#|]/)[0] ?? "").trim().toLowerCase().replace(/\.md$/, "")
  return idx.notes[t] ?? null
}
