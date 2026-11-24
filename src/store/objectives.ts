import { create } from "zustand"
import { api } from "../lib/api"
import { newId } from "../features/intel/types"

export const OBJECTIVE_STATUSES = ["not-started", "in-progress", "achieved", "not-achieved"] as const
export type ObjectiveStatus = (typeof OBJECTIVE_STATUSES)[number]

export interface Objective {
  id: string
  title: string
  status: ObjectiveStatus
  primary: boolean // a crown-jewel objective
  notes: string // how it was achieved
}

interface ObjectivesStore {
  caseName: string
  objectives: Objective[]
  load: (caseName: string) => Promise<void>
  add: (title: string) => void
  update: (id: string, patch: Partial<Omit<Objective, "id">>) => void
  remove: (id: string) => void
}

export const useObjectives = create<ObjectivesStore>((set, get) => {
  const commit = (objectives: Objective[]) => {
    set({ objectives })
    const { caseName } = get()
    if (caseName) void api.writeCaseDoc(caseName, "objectives.json", objectives)
  }

  return {
    caseName: "",
    objectives: [],

    load: async (caseName) => {
      // Claim the case and clear before awaiting so a read never routes to the previous case.
      set({ caseName, objectives: [] })
      const objectives = await api.readCaseDoc<Objective[]>(caseName, "objectives.json")
      if (get().caseName !== caseName) return
      set({ objectives: objectives ?? [] })
    },

    add: (title) => {
      const name = title.trim()
      if (!name) return
      commit([...get().objectives, { id: newId("obj"), title: name, status: "not-started", primary: false, notes: "" }])
    },

    update: (id, patch) => {
      commit(get().objectives.map((o) => (o.id === id ? { ...o, ...patch } : o)))
    },

    remove: (id) => {
      commit(get().objectives.filter((o) => o.id !== id))
    },
  }
})

export function statusLabel(status: ObjectiveStatus): string {
  const words = status.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function objectivesMarkdown(objectives: Objective[]): string {
  if (objectives.length === 0) return "_No objectives recorded._"
  const achieved = objectives.filter((o) => o.status === "achieved").length
  const primary = objectives.filter((o) => o.primary)
  const primaryWon = primary.filter((o) => o.status === "achieved").length
  const lead =
    `${achieved} of ${objectives.length} objectives achieved` +
    (primary.length ? ` (${primaryWon} of ${primary.length} primary).` : ".")
  const cell = (s: string) => s.replace(/\|/g, "\\|")
  const rows = objectives.map(
    (o) => `| ${cell(o.title)} | ${o.primary ? "Primary" : "—"} | ${statusLabel(o.status)} | ${cell(o.notes)} |`
  )
  return [lead, "", "| Objective | Priority | Status | Outcome notes |", "|---|---|---|---|", ...rows].join("\n")
}
