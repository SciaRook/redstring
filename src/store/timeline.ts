import type { TimelineEvent, TimelinePhase } from "../lib/api"
import { changeCaseDoc } from "../lib/caseData/caseDoc"
import { TIMELINE } from "../lib/caseData/docs"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

export const TIMELINE_PHASES: readonly TimelinePhase[] = [
  "initial-access", "execution", "persistence", "privilege-escalation",
  "defense-evasion", "credential-access", "discovery", "lateral-movement",
  "collection", "command-and-control", "exfiltration", "impact",
]

export function inTimeOrder(events: TimelineEvent[]): TimelineEvent[] {
  return [...events].sort((a, b) => a.when.localeCompare(b.when))
}

export function addTimelineEvent(event: Omit<TimelineEvent, "id">) {
  changeCaseDoc(TIMELINE, (events) => inTimeOrder([...events, { ...event, id: newId("tl") }]))
}

export function removeTimelineEvent(id: string) {
  changeCaseDoc(TIMELINE, (events) => events.filter((e) => e.id !== id))
}

export function phaseLabel(phase: TimelinePhase): string {
  const words = phase.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function timelineMarkdown(events: TimelineEvent[]): string {
  if (events.length === 0) return "_No timeline reconstructed._"
  const rows = inTimeOrder(events).map((e) => [e.when.replace("T", " ").replace("Z", ""), phaseLabel(e.phase), e.system, e.event, e.source])
  return markdownTable(["Time (UTC)", "Phase", "System", "Event", "Source"], rows)
}
