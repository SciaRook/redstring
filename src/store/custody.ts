import { create } from "zustand"
import { api, type CustodyItem } from "../lib/api"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

interface CustodyStore {
  caseName: string
  items: CustodyItem[]
  load: (caseName: string) => Promise<void>
  add: () => void
  update: (id: string, patch: Partial<CustodyItem>) => void
  remove: (id: string) => void
}

const blank = (): CustodyItem => ({
  id: newId("ev"),
  exhibit: "",
  description: "",
  source: "",
  acquiredAt: "",
  acquiredBy: "",
  hash: "",
  storage: "",
  notes: "",
})

export const useCustody = create<CustodyStore>((set, get) => {
  const commit = (items: CustodyItem[]) => {
    set({ items })
    const { caseName } = get()
    if (caseName) void api.writeCustody(caseName, items)
  }

  return {
    caseName: "",
    items: [],

    load: async (caseName) => {
      // Claim the case and clear before awaiting
      // This way a read never routes to the previous case
      set({ caseName, items: [] })
      const items = await api.readCustody(caseName)
      if (get().caseName !== caseName) return
      set({ items })
    },

    add: () => commit([...get().items, blank()]),
    update: (id, patch) => commit(get().items.map((e) => (e.id === id ? { ...e, ...patch } : e))),
    remove: (id) => commit(get().items.filter((e) => e.id !== id)),
  }
})

export function custodyMarkdown(items: CustodyItem[]): string {
  if (items.length === 0) return "_No evidence recorded._"
  const rows = items.map((e) => [
    e.exhibit,
    e.description,
    e.source,
    e.acquiredAt.replace("T", " "),
    e.acquiredBy,
    e.hash,
    e.storage,
  ])
  return markdownTable(["Exhibit", "Description", "Acquired from", "Acquired (UTC)", "By", "Hash", "Storage"], rows)
}
