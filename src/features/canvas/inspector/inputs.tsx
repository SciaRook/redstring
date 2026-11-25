import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Eye, EyeOff } from "lucide-react"

type InputProps<T> = {
  label: string
  value: T
  onChange: (value: T) => void
}

type TextFieldProps<T> = InputProps<T> & { mono?: boolean; placeholder?: string }

export function TextInput({ label, value, onChange, mono, placeholder }: TextFieldProps<string>) {
  return (
    <div className="field">
      <label>{label}</label>
      <input
        className={mono ? "mono" : ""}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function LinesInput({ label, value, onChange, mono, placeholder }: TextFieldProps<string[]>) {
  return (
    <div className="field">
      <label>{label}</label>
      <textarea
        rows={3}
        className={mono ? "mono" : ""}
        value={value.join("\n")}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value.split("\n"))}
      />
    </div>
  )
}

export function SecretInput({ label, value, onChange, placeholder }: InputProps<string> & { placeholder?: string }) {
  const { t } = useTranslation()
  const [revealed, setRevealed] = useState(false)
  return (
    <div className="field">
      <label>{label}</label>
      <div className="insp-secret">
        <input
          className="mono"
          type={revealed ? "text" : "password"}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          title={revealed ? t("inspector.hideSecret") : t("inspector.revealSecret")}
          aria-pressed={revealed}
          onClick={() => setRevealed((shown) => !shown)}
        >
          {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      </div>
    </div>
  )
}

export function FlagInput({ label, value, onChange }: InputProps<boolean>) {
  return (
    <label className="field field-inline">
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
