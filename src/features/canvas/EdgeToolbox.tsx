import { useTranslation } from "react-i18next"
import { MapPin } from "lucide-react"

interface EdgeToolboxProps {
  placing: boolean
  onTogglePlacing: () => void
  hasSelectedEdge: boolean
}

export function EdgeToolbox({ placing, onTogglePlacing, hasSelectedEdge }: EdgeToolboxProps) {
  const { t } = useTranslation()
  return (
    <div className="node-library" onClick={(e) => e.stopPropagation()}>
      <div className="node-library-list">
        <button className={`node-library-item ${placing ? "active" : ""}`} onClick={onTogglePlacing}>
          <MapPin size={14} />
          <span>{t("canvas.addWaypoint")}</span>
        </button>
        <div className="node-library-empty">
          {hasSelectedEdge ? t("canvas.waypointHint") : t("canvas.selectEdgeFirst")}
        </div>
      </div>
    </div>
  )
}
