import { HostNode } from "./types"

export function nodeMatches(node: HostNode, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const d = node.data
  return [d.label, d.ip, d.hostname].some((v) => (v ?? "").toLowerCase().includes(q))
}
