import { isMachineData, type CanvasNode, type NodeData } from "./nodeData"
import { filledFields, valueText } from "./nodeFields"

// One value per line, never match queries over two values
const VALUE_SEPARATOR = "\n"

// Search boxes can never return secrets
export function nodeSearchText(data: NodeData): string {
  if (!isMachineData(data)) return data.label.toLowerCase()
  const details = filledFields(data.type, data.fields)
    .filter(({ field }) => field.input !== "secret" && field.input !== "flag")
    .map(({ value }) => valueText(value, VALUE_SEPARATOR))
  return [data.label, data.ip, data.hostname, ...details].filter(Boolean).join(VALUE_SEPARATOR).toLowerCase()
}

export function nodeMatches(node: CanvasNode, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return nodeSearchText(node.data).includes(q)
}
