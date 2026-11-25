import { create } from "zustand"
import { api, type Objective, type ObjectiveStatus } from "../lib/api"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

export const OBJECTIVE_STATUSES: readonly ObjectiveStatus[] = ["not-started", "in-progress", "achieved", "not-achieved"]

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
    if (caseName) void api.writeObjectives(caseName, objectives)
  }

  return {
    caseName: "",
    objectives: [],

    load: async (caseName) => {
      // Claim the case and clear before awaiting
      // This way a read never routes to the previous case
      set({ caseName, objectives: [] })
      const objectives = await api.readObjectives(caseName)
      if (get().caseName !== caseName) return
      set({ objectives })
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
  const rows = objectives.map((o) => [o.title, o.primary ? "Primary" : "—", statusLabel(o.status), o.notes])
  return [lead, "", markdownTable(["Objective", "Priority", "Status", "Outcome notes"], rows)].join("\n")
}
