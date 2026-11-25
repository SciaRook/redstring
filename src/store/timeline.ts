import { create } from "zustand"
import { api, type TimelineEvent, type TimelinePhase } from "../lib/api"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

export const TIMELINE_PHASES: readonly TimelinePhase[] = [
  "initial-access", "execution", "persistence", "privilege-escalation",
  "defense-evasion", "credential-access", "discovery", "lateral-movement",
  "collection", "command-and-control", "exfiltration", "impact",
]

interface TimelineStore {
  caseName: string
  events: TimelineEvent[]
  load: (caseName: string) => Promise<void>
  add: (event: Omit<TimelineEvent, "id">) => void
  remove: (id: string) => void
}

const byWhen = (a: TimelineEvent, b: TimelineEvent) => a.when.localeCompare(b.when)

export const useTimeline = create<TimelineStore>((set, get) => ({
  caseName: "",
  events: [],

  load: async (caseName) => {
    // Claim the new case and clear before awaiting
    // This way a read never routes to the previous case
    set({ caseName, events: [] })
    const events = await api.readTimeline(caseName)
    if (get().caseName !== caseName) return
    set({ events: events.sort(byWhen) })
  },

  add: (event) => {
    const events = [...get().events, { ...event, id: newId("tl") }].sort(byWhen)
    set({ events })
    const { caseName } = get()
    if (caseName) void api.writeTimeline(caseName, events)
  },

  remove: (id) => {
    const events = get().events.filter((e) => e.id !== id)
    set({ events })
    const { caseName } = get()
    if (caseName) void api.writeTimeline(caseName, events)
  },
}))

export function phaseLabel(phase: TimelinePhase): string {
  const words = phase.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function timelineMarkdown(events: TimelineEvent[]): string {
  if (events.length === 0) return "_No timeline reconstructed._"
  const rows = events.map((e) => [e.when.replace("T", " ").replace("Z", ""), phaseLabel(e.phase), e.system, e.event, e.source])
  return markdownTable(["Time (UTC)", "Phase", "System", "Event", "Source"], rows)
}
