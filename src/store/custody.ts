import { create } from "zustand"
import { api } from "../lib/api"
import { newId } from "../features/intel/types"

export interface Evidence {
  id: string
  exhibit: string // exhibit/item number
  description: string // what the item is
  source: string // where/whom it was acquired from
  acquiredAt: string // datetime-local value, recorded as UTC
  acquiredBy: string // examiner who collected it
  hash: string // integrity hash (algorithm + value)
  storage: string // where the item is held
  notes: string // handling notes
}

interface CustodyStore {
  caseName: string
  items: Evidence[]
  load: (caseName: string) => Promise<void>
  add: () => void
  update: (id: string, patch: Partial<Evidence>) => void
  remove: (id: string) => void
}

const blank = (): Evidence => ({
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
  const commit = (items: Evidence[]) => {
    set({ items })
    const { caseName } = get()
    if (caseName) void api.writeCaseDoc(caseName, "custody.json", items)
  }

  return {
    caseName: "",
    items: [],

    load: async (caseName) => {
      // Claim the case and clear before awaiting
      // This way a read never routes to the previous case
      set({ caseName, items: [] })
      const items = await api.readCaseDoc<Evidence[]>(caseName, "custody.json")
      if (get().caseName !== caseName) return
      set({ items: items ?? [] })
    },

    add: () => commit([...get().items, blank()]),
    update: (id, patch) => commit(get().items.map((e) => (e.id === id ? { ...e, ...patch } : e))),
    remove: (id) => commit(get().items.filter((e) => e.id !== id)),
  }
})

export function custodyMarkdown(items: Evidence[]): string {
  if (items.length === 0) return "_No evidence recorded._"
  const cell = (s: string) => s.replace(/\|/g, "\\|")
  const rows = items.map(
    (e) => `| ${cell(e.exhibit)} | ${cell(e.description)} | ${cell(e.source)} | ${e.acquiredAt.replace("T", " ")} | ${cell(e.acquiredBy)} | ${cell(e.hash)} | ${cell(e.storage)} |`
  )
  return [
    "| Exhibit | Description | Acquired from | Acquired (UTC) | By | Hash | Storage |",
    "|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n")
}
