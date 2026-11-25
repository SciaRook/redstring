import { create } from "zustand"
import { api } from "../lib/api"

interface ChecklistStore {
  caseName: string
  done: string[]
  load: (caseName: string) => Promise<void>
  toggle: (id: string) => void
}

export const useChecklist = create<ChecklistStore>((set, get) => ({
  caseName: "",
  done: [],

  load: async (caseName) => {
    // Claim the case and clear before awaiting
    // This way a read never routes to the previous case
    set({ caseName, done: [] })
    const done = await api.readCaseDoc<string[]>(caseName, "checklist.json")
    if (get().caseName !== caseName) return
    set({ done: done ?? [] })
  },

  toggle: (id) => {
    const current = get().done
    const done = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    set({ done })
    const { caseName } = get()
    if (caseName) void api.writeCaseDoc(caseName, "checklist.json", done)
  },
}))
