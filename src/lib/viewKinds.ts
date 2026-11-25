export interface ViewMeta {
  titleKey: string
  rail: boolean
  needsPath: boolean
}

export const VIEW_META = {
  dashboard: { titleKey: "views.dashboard", rail: true, needsPath: false },
  engagement: { titleKey: "views.engagement", rail: true, needsPath: false },
  timeline: { titleKey: "views.timeline", rail: true, needsPath: false },
  objectives: { titleKey: "views.objectives", rail: true, needsPath: false },
  custody: { titleKey: "views.custody", rail: true, needsPath: false },
  checklist: { titleKey: "views.checklist", rail: true, needsPath: false },
  canvas: { titleKey: "views.canvas", rail: true, needsPath: false },
  commands: { titleKey: "views.commands", rail: true, needsPath: false },
  payloads: { titleKey: "views.payloads", rail: true, needsPath: false },
  cracking: { titleKey: "views.cracking", rail: true, needsPath: false },
  overflow: { titleKey: "views.overflow", rail: true, needsPath: false },
  intel: { titleKey: "views.intel", rail: true, needsPath: false },
  report: { titleKey: "views.report", rail: true, needsPath: false },
  note: { titleKey: "views.note", rail: false, needsPath: true },
  reference: { titleKey: "views.reference", rail: false, needsPath: true },
} satisfies Record<string, ViewMeta>

export type TabKind = keyof typeof VIEW_META

export const RAIL_KINDS = (Object.keys(VIEW_META) as TabKind[]).filter((k) => VIEW_META[k].rail)

export function isValidKind(k: string): k is TabKind {
  return k in VIEW_META
}
