import { useTranslation } from "react-i18next"
import { Trash2 } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { useActivity } from "../../../store/activity"
import { Select } from "../../../lib/Select"
import { HOST_STATUSES, hostDisplayName, isAccessMilestone, isHostNode, type CanvasNode, type HostStatus } from "../nodeData"

export default function BulkInspector({ nodes }: { nodes: CanvasNode[] }) {
  const { t } = useTranslation()
  const { updateSelectedNodes, setSelectedStatus, deleteSelectedNodes } = useCanvas()
  const addActivity = useActivity((s) => s.add)
  const hosts = nodes.filter(isHostNode)

  const setStatus = (status: HostStatus) => {
    if (isAccessMilestone(status)) {
      for (const host of hosts) {
        if (host.data.status === status) continue
        addActivity(t("intel.activity.auto.access", { host: hostDisplayName(host.data), status }), "access")
      }
    }
    setSelectedStatus(status)
  }

  return (
    <>
      <div className="insp-head">
        <strong>{t("inspector.bulk.title", { count: nodes.length })}</strong>
        <button className="icon-btn" onClick={deleteSelectedNodes} title={t("inspector.bulk.delete")}>
          <Trash2 size={14} />
        </button>
      </div>
      <div className="field">
        <label>{t("inspector.bulk.setStatus")}</label>
        <Select
          value={undefined}
          options={HOST_STATUSES}
          optionLabel={(status) => t(`canvas.status.${status}`)}
          emptyLabel={t("inspector.bulk.choose")}
          onChange={setStatus}
        />
      </div>
      <div className="field">
        <label>{t("inspector.bulk.setColor")}</label>
        <input type="color" onChange={(event) => updateSelectedNodes({ color: event.target.value })} />
      </div>
      <div className="hint">{t("inspector.bulk.hint", { count: nodes.length, hosts: hosts.length })}</div>
    </>
  )
}
