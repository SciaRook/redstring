import { useState } from "react"
import { useTranslation } from "react-i18next"
import { useActivity } from "../../store/activity"
import { Trash2, ScrollText } from "lucide-react"
import { EmptyState } from "../../lib/EmptyState"

const ACTIVITY_KINDS = ["note", "command", "cred", "flag", "exploit"]

export function ActivityLog() {
  const { t } = useTranslation()
  const { entries, add, remove } = useActivity()
  const [text, setText] = useState("")
  const [kind, setKind] = useState("note")
  const submit = () => {
    add(text, kind)
    setText("")
  }
  return (
    <div className="panel" style={{ flex: 1 }}>
      <strong>{t("intel.activity.title")}</strong>
      <div className="activity-compose">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {ACTIVITY_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          className="activity-input"
          placeholder={t("intel.activity.placeholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button className="primary" onClick={submit}>
          {t("common.add")}
        </button>
      </div>
      {entries.length === 0 && (
        <EmptyState icon={ScrollText} title={t("intel.activity.empty")} body={t("intel.activity.emptyBody")} />
      )}
      {entries.map((e) => (
        <div key={e.ts} className="activity-row">
          <span className="mono hint activity-time">{e.ts.replace("T", " ").slice(5, 19)}</span>
          <span className="tag">{e.kind}</span>
          <span style={{ flex: 1 }}>{e.text}</span>
          <button className="icon-btn" onClick={() => remove(e.ts)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}
