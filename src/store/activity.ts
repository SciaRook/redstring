import type { ActivityEntry, ActivityKind } from "../lib/api"
import { changeCaseDoc } from "../lib/caseData/caseDoc"
import { ACTIVITY } from "../lib/caseData/docs"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

function withEntry(entries: ActivityEntry[], text: string, kind: ActivityKind, ts: string): ActivityEntry[] {
  // Newest first, even when an entry is back-dated to a chosen time
  return [{ id: newId("a"), ts, kind, text }, ...entries].sort((a, b) => b.ts.localeCompare(a.ts))
}

export function logActivity(text: string, kind: ActivityKind = "note", ts?: string) {
  const trimmed = text.trim()
  if (!trimmed) return
  changeCaseDoc(ACTIVITY, (entries) => withEntry(entries, trimmed, kind, ts || new Date().toISOString()))
}

// Copying the same command or payload twice in a row is one use
export function logRepeatableUse(text: string, kind: ActivityKind) {
  changeCaseDoc(ACTIVITY, (entries) => {
    const latest = entries[0]
    if (latest?.kind === kind && latest.text === text) return entries
    return withEntry(entries, text, kind, new Date().toISOString())
  })
}

export function removeActivity(id: string) {
  changeCaseDoc(ACTIVITY, (entries) => entries.filter((e) => e.id !== id))
}

export function activityMarkdown(entries: ActivityEntry[]): string {
  if (entries.length === 0) return "_No activity recorded._"
  const rows = [...entries].reverse().map((e) => [e.ts.replace("T", " ").slice(0, 19), e.kind, e.text])
  return markdownTable(["Time (UTC)", "Type", "Entry"], rows)
}
