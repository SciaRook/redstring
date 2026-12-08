import { useTranslation } from "react-i18next"
import { Trash2, NotebookPen } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { useApp, resolveNote } from "../../../store/app"
import { api } from "../../../lib/api"
import { isMachineData, type NodeData } from "../nodeData"
import { FlagInput, TextInput } from "./inputs"
import MachineSections from "./MachineSections"

export default function NodeInspector({ id, data }: { id: string; data: NodeData }) {
  const { t } = useTranslation()
  const { updateNode, updateText, deleteSelected } = useCanvas()
  const canHaveNote = isMachineData(data) || data.type === "image"

  const generateNote = async () => {
    const app = useApp.getState()
    const label = data.label.trim()
    if (!label) return
    const existing = resolveNote(app.nameIndex, label, app.current?.notes)
    if (existing) {
      app.openTab({ id: existing, kind: "note", title: label, path: existing })
      return
    }
    const caseName = app.current?.meta.name
    if (!caseName) return
    const result = await api.addNote(caseName, label, true)
    if (result.status !== "ok") return
    await app.reloadNotes()
    app.openTab({ id: result.data, kind: "note", title: label, path: result.data })
  }

  return (
    <>
      <div className="insp-head">
        <strong>{t(`canvas.nodeTypes.${data.type}`)}</strong>
        {isMachineData(data) && (
          <button className="icon-btn" title={t("inspector.generateNote")} onClick={() => void generateNote()}>
            <NotebookPen size={14} />
          </button>
        )}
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
