import { getMethodology } from "../../lib/methodologies";
import { PACKS, genericPack } from "./packContent";

export interface Section {
  id: string
  title: string
  body: string
  on: boolean
}

export interface ReportContext {
  author: string
  id: string
  date: string
}

export interface ReportPack {
  title: (ctx: ReportContext) => string
  filename: (ctx: ReportContext) => string
  // Sections before the auto host/finding summaries
  lead: (ctx: ReportContext) => Section[]
  // Sections after them, before per-target notes + appendix
  tail: (ctx: ReportContext) => Section[]
  // Override the default on/off of the auto host/finding/appendix sections, keyed by their id
  auto?: Record<string, boolean>
}

export function getReportPack(kind: string): ReportPack {
  const id = getMethodology(kind).id
  return PACKS[id] ?? genericPack
}
