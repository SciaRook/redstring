import { useState, type DragEvent } from "react"
import { useTranslation } from "react-i18next"
import { Search } from "lucide-react"
import { NODE_CATEGORIES, NODE_TYPES, nodeCategory, nodeIcon, type NodeType } from "./nodeTypes"

export const NODE_DND_MIME = "application/redstring-node"

export function NodeLibrary({ onPick, onClose }: { onPick: (type: NodeType) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState("")

  const needle = query.trim().toLowerCase()
  const matches = (type: NodeType) =>
    !needle ||
    t(`canvas.nodeTypes.${type}`).toLowerCase().includes(needle) ||
    type.includes(needle) ||
    t(`canvas.categories.${nodeCategory(type)}`).toLowerCase().includes(needle)
  const groups = NODE_CATEGORIES.map((category) => ({
    category,
    types: NODE_TYPES.filter((type) => nodeCategory(type) === category && matches(type)),
  })).filter((group) => group.types.length > 0)

  const onDragStart = (e: DragEvent, type: NodeType) => {
    e.dataTransfer.setData(NODE_DND_MIME, type)
    e.dataTransfer.effectAllowed = "move"
  }

  return (
    <div className="node-library" onClick={(e) => e.stopPropagation()}>
      <div className="node-library-search">
        <Search size={13} />
        <input
          autoFocus
          placeholder={t("canvas.searchNodes")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose()
          }}
        />
      </div>
      <div className="node-library-list">
        {groups.map((group) => (
          <div key={group.category} className="node-library-group">
            <div className="node-library-cat">{t(`canvas.categories.${group.category}`)}</div>
            {group.types.map((type) => {
              const Icon = nodeIcon(type)
              return (
                <button
                  key={type}
                  className="node-library-item"
                  draggable
                  onDragStart={(e) => onDragStart(e, type)}
                  onClick={() => onPick(type)}
                >
                  <Icon size={14} />
                  <span>{t(`canvas.nodeTypes.${type}`)}</span>
                </button>
              )
            })}
          </div>
        ))}
        {groups.length === 0 && <div className="node-library-empty">{t("palette.noMatches")}</div>}
      </div>
    </div>
  )
}
