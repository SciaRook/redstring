import { create } from "zustand"
import { api } from "../lib/api"

export interface LogEntry {
  ts: string
  kind: string
  text: string
}

interface ActivityStore {
  caseName: string
  entries: LogEntry[]
  load: (caseName: string) => Promise<void>
  add: (text: string, kind?: string, ts?: string) => void
  remove: (ts: string) => void
}

export const useActivity = create<ActivityStore>((set, get) => ({
  caseName: "",
  entries: [],

  load: async (caseName) => {
    // Claim the new case and clear entries before awaiting
    // A logged step during the read never routes to the previous case.
    set({ caseName, entries: [] })
    const entries = await api.readCaseDoc<LogEntry[]>(caseName, "activity.json")
    if (get().caseName !== caseName) return
    set({ entries: entries ?? [] })
  },

  add: (text, kind = "note", ts) => {
    const t = text.trim()
    if (!t) return
    // Keep newest first even when an entry is back-dated to a chosen time.
    const entries = [{ ts: ts || new Date().toISOString(), kind, text: t }, ...get().entries].sort((a, b) =>
      b.ts.localeCompare(a.ts)
    )
    set({ entries })
    const { caseName } = get()
    if (caseName) void api.writeCaseDoc(caseName, "activity.json", entries)
  },

  remove: (ts) => {
    const entries = get().entries.filter((e) => e.ts !== ts)
    set({ entries })
    const { caseName } = get()
    if (caseName) void api.writeCaseDoc(caseName, "activity.json", entries)
  },
}))

export function activityMarkdown(entries: LogEntry[]): string {
  if (entries.length === 0) return "_No activity recorded._"
  const rows = [...entries]
    .reverse()
    .map((e) => `| ${e.ts.replace("T", " ").slice(0, 19)} | ${e.kind} | ${e.text.replace(/\|/g, "\\|")} |`)
  return ["| Time (UTC) | Type | Entry |", "|---|---|---|", ...rows].join("\n")
}
