import { useTranslation } from "react-i18next"
import { useCanvas } from "../../../store/canvas"
import { Select } from "../../../lib/Select"
import type { MachineData } from "../nodeData"
import {
  flagValue,
  linesValue,
  machineFields,
  textValue,
  withFieldValue,
  type FieldDef,
  type FieldValue,
} from "../nodeFields"
import { FlagInput, LinesInput, SecretInput, TextInput } from "./inputs"

const NO_CHOICE = "-"

export default function TypeFields({ id, data }: { id: string; data: MachineData }) {
  const { t } = useTranslation()
  const { updateMachine } = useCanvas()
  const fields = machineFields(data.type)
  if (fields.length === 0) return null

  const setValue = (key: string, value: FieldValue) => updateMachine(id, { fields: withFieldValue(data.fields, key, value) })

  return (
    <div className="insp-details">
      <div className="insp-details-title">{t("inspector.typeDetails", { type: t(`canvas.nodeTypes.${data.type}`) })}</div>
      {fields.map((field) => (
        <FieldEditor
          key={field.key}
          field={field}
          labelKey={`canvas.fields.${data.type}.${field.key}`}
          value={data.fields?.[field.key]}
          onChange={(value) => setValue(field.key, value)}
        />
      ))}
    </div>
  )
}

type FieldEditorProps = {
  field: FieldDef
  labelKey: string
  value: FieldValue | undefined
  onChange: (value: FieldValue) => void
}

function FieldEditor({ field, labelKey, value, onChange }: FieldEditorProps) {
  const { t } = useTranslation()
  const label = t(`${labelKey}.label`)
  // Choices and flags have no example to show
  const hint = () => t(`${labelKey}.hint`)
  switch (field.input) {
    case "text":
      return <TextInput label={label} value={textValue(value)} onChange={onChange} mono={field.mono} placeholder={hint()} />
    case "lines":
      return <LinesInput label={label} value={linesValue(value)} onChange={onChange} mono={field.mono} placeholder={hint()} />
    case "secret":
      return <SecretInput label={label} value={textValue(value)} onChange={onChange} placeholder={hint()} />
    case "flag":
      return <FlagInput label={label} value={flagValue(value)} onChange={onChange} />
    case "choice":
      return (
        <div className="field">
          <label>{label}</label>
          <Select
            value={field.options.find((option) => option === value)}
            options={field.options}
            emptyLabel={NO_CHOICE}
            onChange={onChange}
            onClear={() => onChange("")}
          />
        </div>
      )
  }
}
