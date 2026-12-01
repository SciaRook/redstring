import { useTranslation } from "react-i18next"
import { Undo2, Redo2, Cable, Plus, FileInput, ImageDown, X, Search, Palette, Spline } from "lucide-react"
import { NodeLibrary } from "./NodeLibrary"
import { EdgeToolbox } from "./EdgeToolbox"
import { type NodeType } from "./nodeTypes"

interface CanvasToolbarProps {
  note: string
  libOpen: boolean
  onToggleLib: () => void
  onCloseLib: () => void
  onPick: (type: NodeType) => void
  edgeToolOpen: boolean
  onToggleEdgeTool: () => void
  placingWaypoint: boolean
  onTogglePlacing: () => void
  hasSelectedEdge: boolean
  filter: string
  onFilter: (value: string) => void
  onImportScan: () => void
  onExportImage: () => void
  showTunnels: boolean
  onToggleTunnels: () => void
  showLegend: boolean
  onToggleLegend: () => void
  onUndo: () => void
  onRedo: () => void
}

export function CanvasToolbar({
  note,
  libOpen,
  onToggleLib,
  onCloseLib,
  onPick,
  edgeToolOpen,
  onToggleEdgeTool,
  placingWaypoint,
  onTogglePlacing,
  hasSelectedEdge,
  filter,
  onFilter,
  onImportScan,
  onExportImage,
  showTunnels,
  onToggleTunnels,
  showLegend,
  onToggleLegend,
  onUndo,
  onRedo,
}: CanvasToolbarProps) {
  const { t } = useTranslation()
  return (
    <div className="toolbar">
      <div className="node-library-anchor">
        <button className="icon-btn" onClick={onToggleLib}>
          {libOpen ? <X size={14} /> : <Plus size={14} />} {t("canvas.addNode")}
        </button>
        {libOpen && <NodeLibrary onPick={onPick} onClose={onCloseLib} />}
      </div>
      <div className="node-library-anchor">
        <button className={`icon-btn ${placingWaypoint ? "active" : ""}`} onClick={onToggleEdgeTool}>
          {edgeToolOpen ? <X size={14} /> : <Spline size={14} />} {t("canvas.edges")}
        </button>
        {edgeToolOpen && (
          <EdgeToolbox placing={placingWaypoint} onTogglePlacing={onTogglePlacing} hasSelectedEdge={hasSelectedEdge} />
        )}
      </div>
      <div className="toolbar-search">
        <Search size={13} />
        <input placeholder={t("canvas.find")} value={filter} onChange={(e) => onFilter(e.target.value)} />
      </div>
      <span className="spacer" />
      {note && <span className="pill ok">{note}</span>}
      <button className="icon-btn" onClick={onImportScan}>
        <FileInput size={14} /> {t("canvas.importScan")}
      </button>
      <button className="icon-btn" onClick={onExportImage}>
        <ImageDown size={14} /> {t("canvas.exportImage")}
      </button>
      <button className="icon-btn" onClick={onToggleTunnels}>
        <Cable size={14} /> {showTunnels ? t("canvas.hideTunnels") : t("canvas.showTunnels")}
      </button>
      <button className="icon-btn" onClick={onToggleLegend}>
        <Palette size={14} /> {showLegend ? t("canvas.hideLegend") : t("canvas.showLegend")}
      </button>
      <button className="icon-btn" title={t("canvas.undo")} onClick={onUndo}>
        <Undo2 size={14} />
      </button>
      <button className="icon-btn" title={t("canvas.redo")} onClick={onRedo}>
        <Redo2 size={14} />
      </button>
    </div>
  )
}
