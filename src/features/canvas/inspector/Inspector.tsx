import { useTranslation } from "react-i18next"
import { useCanvas } from "../../../store/canvas"
import NodeInspector from "./NodeInspector"
import EdgeInspector from "./EdgeInspector"
import BulkInspector from "./BulkInspector"

export default function Inspector() {
  return (
    <div className="inspector">
      <InspectorBody />
    </div>
  )
}

function InspectorBody() {
  const { t } = useTranslation()
  const { selected, selectedEdge, nodes } = useCanvas()
  const selectedNodes = nodes.filter((node) => node.selected)
  if (selectedNodes.length > 1) return <BulkInspector nodes={selectedNodes} />
  if (selectedEdge) return <EdgeInspector id={selectedEdge} />
  const node = nodes.find((candidate) => candidate.id === selected)
  if (!node) return <div className="hint">{t("inspector.empty")}</div>
  return <NodeInspector id={node.id} data={node.data} />
}
