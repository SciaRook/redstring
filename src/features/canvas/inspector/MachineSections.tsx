import { useTranslation } from "react-i18next"
import { useCanvas } from "../../../store/canvas"
import { useActivity } from "../../../store/activity"
import { ROLES } from "../../../lib/template"
import { Select } from "../../../lib/Select"
import {
  HOST_STATUSES,
  hostDisplayName,
  isAccessMilestone,
  type HostStatus,
  type MachineData,
  type MachinePatch,
} from "../nodeData"
import { OPERATING_SYSTEMS, machineTypeDef, type MachineSection } from "../nodeTypes"
import { SecretInput, TextInput } from "./inputs"
import TypeFields from "./TypeFields"
import PortsSection from "./PortsSection"

const NO_OPERATING_SYSTEM = "-"

type SectionProps = { id: string; data: MachineData }

// Each type shows only the sections that apply to it, always in this order
export default function MachineSections({ id, data }: SectionProps) {
  const { t } = useTranslation()
  const { updateMachine } = useCanvas()
  const update = (patch: MachinePatch) => updateMachine(id, patch)
  const sections = machineTypeDef(data.type).sections
  const has = (section: MachineSection) => sections.includes(section)

  return (
    <>
      {has("address") && (
        <>
          <TextInput label={t("inspector.ip")} value={data.ip ?? ""} onChange={(ip) => update({ ip })} mono />
          <TextInput label={t("inspector.hostname")} value={data.hostname ?? ""} onChange={(hostname) => update({ hostname })} mono />
        </>
      )}
      {(has("system") || has("progress")) && (
        <SystemAndProgress id={id} data={data} showSystem={has("system")} showProgress={has("progress")} />
      )}
      {has("role") && (
        <div className="field">
          <label>{t("inspector.role")}</label>
          <Select
            value={data.role}
            options={ROLES}
            emptyLabel={t("inspector.none")}
            onChange={(role) => update({ role })}
            onClear={() => update({ role: undefined })}
          />
        </div>
      )}
      {has("domain") && (
        <TextInput label={t("inspector.domain")} value={data.domain ?? ""} onChange={(domain) => update({ domain })} mono />
      )}
      <TypeFields id={id} data={data} />
      {has("credentials") && (
        <>
          <TextInput label={t("inspector.user")} value={data.user ?? ""} onChange={(user) => update({ user })} mono />
          <SecretInput label={t("inspector.password")} value={data.pass ?? ""} onChange={(pass) => update({ pass })} />
          <TextInput label={t("inspector.ntHash")} value={data.hash ?? ""} onChange={(hash) => update({ hash })} mono />
        </>
      )}
      {has("ports") && <PortsSection id={id} data={data} />}
    </>
  )
}

function SystemAndProgress({ id, data, showSystem, showProgress }: SectionProps & { showSystem: boolean; showProgress: boolean }) {
  const { t } = useTranslation()
  const { updateMachine } = useCanvas()
  const addActivity = useActivity((s) => s.add)

  const setStatus = (status: HostStatus) => {
    updateMachine(id, { status })
    if (status !== data.status && isAccessMilestone(status)) {
      addActivity(t("intel.activity.auto.access", { host: hostDisplayName(data), status }), "access")
    }
  }

  return (
    <div className="row">
      {showSystem && (
        <div className="field">
          <label>{t("inspector.os")}</label>
          <Select
            value={data.os}
            options={OPERATING_SYSTEMS}
            emptyLabel={NO_OPERATING_SYSTEM}
            onChange={(os) => updateMachine(id, { os })}
            onClear={() => updateMachine(id, { os: undefined })}
          />
        </div>
      )}
      {showProgress && (
        <div className="field">
          <label>{t("inspector.status")}</label>
          <Select
            value={data.status}
            options={HOST_STATUSES}
            optionLabel={(status) => t(`canvas.status.${status}`)}
            onChange={setStatus}
          />
        </div>
      )}
    </div>
  )
}
