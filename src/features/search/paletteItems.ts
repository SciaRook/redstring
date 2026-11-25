import { RAIL_VIEWS } from "../../lib/views"
import type { TabKind } from "../../lib/viewKinds"
import type { CaseMeta } from "../../lib/api"
import { hostDisplayName, isHostNode, type CanvasNode } from "../canvas/nodeData"
import { nodeSearchText } from "../canvas/filter"
import type { Finding, Credential } from "../intel/types"

export type PaletteItem = {
  id: string
  label: string
  sub?: string
  // Matched by the filter but not shown, like a user's SID or a site's URL
  keywords?: string
  group: string
  run: () => void
}

export type PaletteDeps = {
  t: (key: string) => string
  cases: CaseMeta[]
  currentCase: string | null
  nodes: CanvasNode[]
  findings: Finding[]
  creds: Credential[]
  openView: (kind: TabKind) => void
  openCase: (name: string) => void
  selectHost: (id: string) => void
  openIntel: () => void
  newCase: () => void
  openSettings: () => void
}

export function buildPaletteItems(d: PaletteDeps): PaletteItem[] {
  const items: PaletteItem[] = []

  for (const v of RAIL_VIEWS) {
    items.push({ id: `view:${v.kind}`, label: d.t(v.titleKey), group: "goto", run: () => d.openView(v.kind) })
  }

  items.push({ id: "action:new-case", label: d.t("palette.action.newCase"), group: "actions", run: d.newCase })
  items.push({ id: "action:settings", label: d.t("palette.action.settings"), group: "actions", run: d.openSettings })

  for (const c of d.cases) {
    if (c.name === d.currentCase) continue
    items.push({ id: `case:${c.name}`, label: c.name, sub: c.kind, group: "cases", run: () => d.openCase(c.name) })
  }

  for (const n of d.nodes) {
    if (!isHostNode(n)) continue
    const label = hostDisplayName(n.data)
    if (!label) continue
    const sub = n.data.hostname && n.data.ip ? n.data.ip : undefined
    const keywords = nodeSearchText(n.data)
    items.push({ id: `host:${n.id}`, label, sub, keywords, group: "hosts", run: () => d.selectHost(n.id) })
  }

  for (const f of d.findings) {
    if (!f.title) continue
    items.push({ id: `finding:${f.id}`, label: f.title, sub: f.severity, group: "findings", run: d.openIntel })
  }

  for (const c of d.creds) {
    const label = c.username || c.domain
    if (!label) continue
    items.push({ id: `cred:${c.id}`, label, sub: c.domain || undefined, group: "creds", run: d.openIntel })
  }

  return items
}

export function filterItems(items: PaletteItem[], query: string): PaletteItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items.filter((it) => [it.label, it.sub, it.keywords].some((text) => text?.toLowerCase().includes(q)))
}
