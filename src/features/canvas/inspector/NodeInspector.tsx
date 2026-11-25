import { useTranslation } from "react-i18next"
import { Trash2 } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { isMachineData, type NodeData } from "../nodeData"
import { FlagInput, TextInput } from "./inputs"
import MachineSections from "./MachineSections"

export default function NodeInspector({ id, data }: { id: string; data: NodeData }) {
  const { t } = useTranslation()
  const { updateNode, updateText, deleteSelected } = useCanvas()
  const canHaveNote = isMachineData(data) || data.type === "image"
  return (
    <>
      <div className="insp-head">
        <strong>{t(`canvas.nodeTypes.${data.type}`)}</strong>
        <button className="icon-btn" onClick={deleteSelected}>
          <Trash2 size={14} />
        </button>
      </div>
      <TextInput label={t("inspector.label")} value={data.label} onChange={(label) => updateNode(id, { label })} />
      {(data.type === "note" || data.type === "command") && (
        <div className="field">
          <textarea rows={5} className="mono" value={data.text} onChange={(event) => updateText(id, event.target.value)} />
        </div>
      )}
      {isMachineData(data) && <MachineSections id={id} data={data} />}
      <TextInput label={t("inspector.color")} value={data.color ?? ""} onChange={(color) => updateNode(id, { color })} />
      {canHaveNote && (
        <div className="field">
          <label>{t("inspector.note")}</label>
          <textarea rows={4} value={data.note ?? ""} onChange={(event) => updateNode(id, { note: event.target.value })} />
          <FlagInput label={t("inspector.showNote")} value={!!data.noteShown} onChange={(noteShown) => updateNode(id, { noteShown })} />
        </div>
      )}
    </>
  )
}
