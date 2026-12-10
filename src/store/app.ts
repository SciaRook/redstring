import { create } from "zustand"
import { api, CaseData, CaseMeta, Settings, RuleSet, ServiceEntry, NameIndex, NoteEntry } from "../lib/api"
import { getMethodology } from "../lib/methodologies"
import { isValidKind, type TabKind } from "../lib/viewKinds"
import { errorMessage, unwrap } from "../lib/errors"
import { caseKey, queryClient } from "../lib/caseData/client"
import { clearSaveFailure, recordSaveFailure } from "../lib/caseData/saveFailures"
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
  moveTab: (fromId: string, toId: string) => void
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
        api.getSettings().then(unwrap),
        api.environment().then(unwrap),
        api.nameIndex().then(unwrap),
        api.loadRules().then(unwrap),
        api.serviceMap().then(unwrap),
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
    unwrap(await api.saveSettings(s))
    const [env, nameIndex] = await Promise.all([api.environment().then(unwrap), api.nameIndex().then(unwrap)])
    set({ settings: s, env, nameIndex })
    await get().refreshCases()
  },

  saveMeta: async (meta) => {
    unwrap(await api.saveCaseMeta(meta))
    const cur = get().current
    if (cur) set({ current: { ...cur, meta } })
    await get().refreshCases()
  },

  refreshCases: async () => set({ cases: unwrap(await api.listCases()) }),

  openCase: async (name) => {
    const data = unwrap(await api.loadCase(name))
    // A damaged session only lists the open tabs. The case still opens on its first view
    const sessionResult = await api.readSession(name)
    const session = sessionResult.status === "ok" ? (sessionResult.data as Session | null) : null
    let tabs: Tab[] = session?.tabs ?? []
    const notePaths = new Set(data.notes.map((n) => n.path))
    tabs = tabs.filter((t) => {
      if (!isValidKind(t.kind)) return false
      if (t.kind === "note") return !!t.path && notePaths.has(t.path)
      return true
    })
    if (tabs.length === 0) {
      const firstView = getMethodology(data.meta.kind).firstView
      tabs = [{ id: firstView, kind: firstView, title: firstView }]
    }
    const sessionTab = session ? tabs.find((t) => t.id === session.activeTab) : undefined
    const active = sessionTab?.id ?? tabs[0]?.id ?? ""
    set({ current: data, tabs, activeTab: active, cursors: session?.cursors ?? {}, dirty: new Set() })
    const s = get().settings
    if (s) unwrap(await api.saveSettings({ ...s, lastCase: name }))
    set({ settings: s ? { ...s, lastCase: name } : s })
  },

  deleteCase: async (name) => {
    unwrap(await api.deleteCase(name))
    queryClient.removeQueries({ queryKey: caseKey(name) })
    const { current, settings } = get()
    if (current?.meta.name === name) {
      if (sessionTimer) window.clearTimeout(sessionTimer)
      set({ current: null, tabs: [], activeTab: "", cursors: {}, dirty: new Set() })
    }
    if (settings?.lastCase === name) {
      const s = { ...settings, lastCase: "" }
      unwrap(await api.saveSettings(s))
      set({ settings: s })
    }
    await get().refreshCases()
  },

  deleteAllCases: async () => {
    const n = unwrap(await api.deleteAllCases())
    queryClient.removeQueries({ queryKey: ["case"] })
    const { settings } = get()
    if (sessionTimer) window.clearTimeout(sessionTimer)
    set({ current: null, tabs: [], activeTab: "", cursors: {}, dirty: new Set() })
    if (settings?.lastCase) {
      const s = { ...settings, lastCase: "" }
      unwrap(await api.saveSettings(s))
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

  moveTab: (fromId, toId) => {
    if (fromId === toId) return
    const { tabs } = get()
    const from = tabs.findIndex((t) => t.id === fromId)
    const to = tabs.findIndex((t) => t.id === toId)
    if (from < 0 || to < 0) return
    const next = [...tabs]
    const [moved] = next.splice(from, 1)
    if (!moved) return
    next.splice(to, 0, moved)
    set({ tabs: next })
    get().persistSession()
  },

  setCursor: (id, line) => set({ cursors: { ...get().cursors, [id]: line } }),

  reloadNotes: async () => {
    const { current } = get()
    if (!current) return
    const data = unwrap(await api.loadCase(current.meta.name))
    const nameIndex = unwrap(await api.nameIndex())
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
    const caseName = current.meta.name
    sessionTimer = window.setTimeout(() => {
      const session: Session = { tabs, activeTab, cursors }
      void api.writeSession(caseName, session).then((result) => {
        if (result.status === "ok") clearSaveFailure(caseName, "session")
        else recordSaveFailure({ caseName, part: "session", message: errorMessage(result.error) })
      })
    }, 800)
  },
}))

export function storageBase(vaultRoot: string, dataDir: string): string {
  return dataDir.trim() ? dataDir : vaultRoot
}

export function resolveImage(
  idx: NameIndex,
  caseDir: string,
  storageBase: string,
  vaultRoot: string,
  name: string,
): string | null {
  const base = (name.split("|")[0] ?? "").trim()
  const file = base.split(/[\\/]/).pop()?.toLowerCase() ?? ""
  const rel = idx.files[file]
  // Build the name index from the vault to resolve indexed attachments against the vault root
  if (rel && vaultRoot.trim()) return `${vaultRoot}/${rel}`
  // Otherwise it's a case attachment stored under the case images dir
  return `${storageBase}/${caseDir}/images/${base}`
}

function noteMatches(n: NoteEntry, t: string): boolean {
  const name = n.name.toLowerCase().replace(/\.md$/, "")
  const stem = name.split(/[\\/]/).pop()
  const pathStem = n.path.toLowerCase().replace(/\.md$/, "").split(/[\\/]/).pop()
  return name === t || stem === t || pathStem === t
}

export function resolveNote(idx: NameIndex, target: string, caseNotes?: readonly NoteEntry[]): string | null {
  const t = (target.split(/[#|]/)[0] ?? "").trim().toLowerCase().replace(/\.md$/, "")
  const fromIndex = idx.notes[t]
  if (fromIndex) return fromIndex
  return caseNotes?.find((n) => noteMatches(n, t))?.path ?? null
}
