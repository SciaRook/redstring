import type { Objective, ObjectiveStatus } from "../lib/api"
import { changeCaseDoc } from "../lib/caseData/caseDoc"
import { OBJECTIVES } from "../lib/caseData/docs"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

export const OBJECTIVE_STATUSES: readonly ObjectiveStatus[] = ["not-started", "in-progress", "achieved", "not-achieved"]

export function addObjective(title: string) {
  const name = title.trim()
  if (!name) return
  const objective: Objective = { id: newId("obj"), title: name, status: "not-started", primary: false, notes: "" }
  changeCaseDoc(OBJECTIVES, (objectives) => [...objectives, objective])
}

export function updateObjective(id: string, patch: Partial<Omit<Objective, "id">>) {
  changeCaseDoc(OBJECTIVES, (objectives) => objectives.map((o) => (o.id === id ? { ...o, ...patch } : o)))
}

export function removeObjective(id: string) {
  changeCaseDoc(OBJECTIVES, (objectives) => objectives.filter((o) => o.id !== id))
}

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
  const rows = objectives.map((o) => [o.title, o.primary ? "Primary" : "-", statusLabel(o.status), o.notes])
  return [lead, "", markdownTable(["Objective", "Priority", "Status", "Outcome notes"], rows)].join("\n")
}
