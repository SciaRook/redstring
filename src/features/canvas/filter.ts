import { isMachineData, type CanvasNode } from "./nodeData"

export function nodeMatches(node: CanvasNode, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const data = node.data
  const texts = isMachineData(data) ? [data.label, data.ip, data.hostname] : [data.label]
  return texts.some((text) => (text ?? "").toLowerCase().includes(q))
}
