import { create } from "zustand"
import { api, type ActivityEntry, type ActivityKind } from "../lib/api"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

interface ActivityStore {
  caseName: string
  entries: ActivityEntry[]
  load: (caseName: string) => Promise<void>
  add: (text: string, kind?: ActivityKind, ts?: string) => void
  remove: (id: string) => void
}

export const useActivity = create<ActivityStore>((set, get) => ({
  caseName: "",
  entries: [],

  load: async (caseName) => {
    // Claim the new case and clear entries before awaiting
    // A logged step during the read never routes to the previous case
    set({ caseName, entries: [] })
    const entries = await api.readActivity(caseName)
    if (get().caseName !== caseName) return
    set({ entries })
  },

  add: (text, kind = "note", ts) => {
    const t = text.trim()
    if (!t) return
    // Keep newest first even when an entry is back-dated to a chosen time
    const entries = [{ id: newId("a"), ts: ts || new Date().toISOString(), kind, text: t }, ...get().entries].sort((a, b) =>
      b.ts.localeCompare(a.ts)
    )
    set({ entries })
    const { caseName } = get()
    if (caseName) void api.writeActivity(caseName, entries)
  },

  remove: (id) => {
    const entries = get().entries.filter((e) => e.id !== id)
    set({ entries })
    const { caseName } = get()
    if (caseName) void api.writeActivity(caseName, entries)
  },
}))

export function activityMarkdown(entries: ActivityEntry[]): string {
  if (entries.length === 0) return "_No activity recorded._"
  const rows = [...entries].reverse().map((e) => [e.ts.replace("T", " ").slice(0, 19), e.kind, e.text])
  return markdownTable(["Time (UTC)", "Type", "Entry"], rows)
}
