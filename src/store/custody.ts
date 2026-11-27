import type { CustodyItem } from "../lib/api"
import { changeCaseDoc } from "../lib/caseData/caseDoc"
import { CUSTODY } from "../lib/caseData/docs"
import { markdownTable } from "../lib/markdownTable"
import { newId } from "../features/intel/types"

const blank = (): CustodyItem => ({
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

export function addExhibit() {
  changeCaseDoc(CUSTODY, (items) => [...items, blank()])
}

export function updateExhibit(id: string, patch: Partial<CustodyItem>) {
  changeCaseDoc(CUSTODY, (items) => items.map((e) => (e.id === id ? { ...e, ...patch } : e)))
}

export function removeExhibit(id: string) {
  changeCaseDoc(CUSTODY, (items) => items.filter((e) => e.id !== id))
}

export function custodyMarkdown(items: CustodyItem[]): string {
  if (items.length === 0) return "_No evidence recorded._"
  const rows = items.map((e) => [
    e.exhibit,
    e.description,
    e.source,
    e.acquiredAt.replace("T", " "),
    e.acquiredBy,
    e.hash,
    e.storage,
  ])
  return markdownTable(["Exhibit", "Description", "Acquired from", "Acquired (UTC)", "By", "Hash", "Storage"], rows)
}
