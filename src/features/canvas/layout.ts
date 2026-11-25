import { isGroupNode, type CanvasNode } from "./nodeData"

type Point = { x: number; y: number }
type Size = { width: number; height: number }

function nodeSize(node: CanvasNode): Size {
  const styleWidth = typeof node.style?.width === "number" ? node.style.width : 0
  const styleHeight = typeof node.style?.height === "number" ? node.style.height : 0
  return { width: node.measured?.width ?? styleWidth, height: node.measured?.height ?? styleHeight }
}

// Child positions are stored relative to their group
function absolutePosition(node: CanvasNode, byId: Map<string, CanvasNode>): Point {
  const parent = node.parentId ? byId.get(node.parentId) : undefined
  if (!parent) return { x: node.position.x, y: node.position.y }
  return { x: parent.position.x + node.position.x, y: parent.position.y + node.position.y }
}

function contains(group: CanvasNode, point: Point): boolean {
  const size = nodeSize(group)
  return (
    point.x >= group.position.x &&
    point.x <= group.position.x + size.width &&
    point.y >= group.position.y &&
    point.y <= group.position.y + size.height
  )
}

// The smallest group under the point wins, this way nested subnets parent correctly
function innermostGroupAt(nodes: CanvasNode[], point: Point, excludeId: string): CanvasNode | undefined {
  let best: CanvasNode | undefined
  let bestArea = Infinity
  for (const group of nodes) {
    if (!isGroupNode(group) || group.id === excludeId || !contains(group, point)) continue
    const size = nodeSize(group)
    const area = size.width * size.height
    if (area < bestArea) {
      best = group
      bestArea = area
    }
  }
  return best
}

// Parent the dragged node to the group under its center, or detach it from its old one
export function reparent(nodes: CanvasNode[], draggedId: string): CanvasNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const dragged = byId.get(draggedId)
  if (!dragged || isGroupNode(dragged)) return nodes

  const origin = absolutePosition(dragged, byId)
  const size = nodeSize(dragged)
  const center = { x: origin.x + size.width / 2, y: origin.y + size.height / 2 }
  const parent = innermostGroupAt(nodes, center, draggedId)
  if (parent?.id === dragged.parentId) return nodes

  const position = parent ? { x: origin.x - parent.position.x, y: origin.y - parent.position.y } : origin
  return nodes.map((node) => (node.id === draggedId ? { ...node, parentId: parent?.id, position } : node))
}
