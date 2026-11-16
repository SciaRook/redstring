import { useMemo, useState, type DragEvent } from "react"
import { Search } from "lucide-react"
import { NODE_TYPES, NodeCategory, HostType } from "./types"
import { nodeIcon } from "./nodes"

const CATEGORY_LABEL: Record<NodeCategory, string> = {
  endpoint: "Endpoints",
  infrastructure: "Infrastructure",
  service: "Services",
  identity: "Identity",
  structure: "Structure",
}
const CATEGORY_ORDER: NodeCategory[] = ["endpoint", "infrastructure", "service", "identity", "structure"]

export const NODE_DND_MIME = "application/redstring-node"

export function NodeLibrary({ onPick, onClose }: { onPick: (t: HostType) => void; onClose: () => void }) {
  const [q, setQ] = useState("")
  const groups = useMemo(() => {
    const query = q.trim().toLowerCase()
    const match = (d: (typeof NODE_TYPES)[number]) =>
      !query || d.label.toLowerCase().includes(query) || d.type.includes(query) || d.category.includes(query)
    return CATEGORY_ORDER.map((cat) => ({ cat, items: NODE_TYPES.filter((d) => d.category === cat && match(d)) })).filter(
      (g) => g.items.length > 0
    )
  }, [q])

  const onDragStart = (e: DragEvent, type: HostType) => {
    e.dataTransfer.setData(NODE_DND_MIME, type)
    e.dataTransfer.effectAllowed = "move"
  }

  return (
    <div className="node-library" onClick={(e) => e.stopPropagation()}>
      <div className="node-library-search">
        <Search size={13} />
        <input
          autoFocus
          placeholder="Search nodes"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose()
          }}
        />
      </div>
      <div className="node-library-list">
        {groups.map((g) => (
          <div key={g.cat} className="node-library-group">
            <div className="node-library-cat">{CATEGORY_LABEL[g.cat]}</div>
            {g.items.map((d) => {
              const Icon = nodeIcon(d.type)
              return (
                <button
                  key={d.type}
                  className="node-library-item"
                  draggable
                  onDragStart={(e) => onDragStart(e, d.type)}
                  onClick={() => onPick(d.type)}
                >
                  <Icon size={14} />
                  <span>{d.label}</span>
                </button>
              )
            })}
          </div>
        ))}
        {groups.length === 0 && <div className="node-library-empty">No matches</div>}
      </div>
    </div>
  )
}
