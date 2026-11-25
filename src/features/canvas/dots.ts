// Connection dots on a node's left and right sides, identified as "l0", "l1", "r0" and so on

export type DotSide = "l" | "r"
export type DotDirection = "in" | "out"

export type DotMeta = {
  iface?: string
  dir?: DotDirection
}

export function handleSide(handle: string): DotSide | undefined {
  const side = handle[0]
  return side === "l" || side === "r" ? side : undefined
}

// Every used dot plus one empty dot to connect the next edge to
export function dotsForSide(used: string[], side: DotSide): string[] {
  let highest = -1
  for (const handle of used) {
    if (handleSide(handle) === side) highest = Math.max(highest, Number(handle.slice(1)) || 0)
  }
  return Array.from({ length: highest + 2 }, (_, i) => `${side}${i}`)
}

// A gap would leave a dangling dot in the middle of the side
export function sideContiguous(
  edges: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }[],
  nodeId: string,
  side: DotSide,
): boolean {
  const indexes: number[] = []
  for (const edge of edges) {
    if (edge.source === nodeId && edge.sourceHandle && handleSide(edge.sourceHandle) === side) {
      indexes.push(Number(edge.sourceHandle.slice(1)))
    }
    if (edge.target === nodeId && edge.targetHandle && handleSide(edge.targetHandle) === side) {
      indexes.push(Number(edge.targetHandle.slice(1)))
    }
  }
  const unique = [...new Set(indexes)].sort((a, b) => a - b)
  return unique.every((value, i) => value === i)
}

export function nextDirection(current?: DotDirection): DotDirection | undefined {
  if (current === undefined) return "out"
  if (current === "out") return "in"
  return undefined
}
