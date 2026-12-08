import { useState } from "react"
import { useTranslation } from "react-i18next"
import { logActivity, removeActivity } from "../../store/activity"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { ACTIVITY } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import { Trash2, ScrollText, Calendar, Clock } from "lucide-react"
import { EmptyState } from "../../lib/EmptyState"
import { Select } from "../../lib/Select"
import type { ActivityKind } from "../../lib/api"

const ACTIVITY_KINDS: readonly ActivityKind[] = ["note", "command", "cred", "flag", "exploit"]

const pad = (n: number) => String(n).padStart(2, "0")
const nowDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const nowTime = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
// Show entries in the user's local time
const localStamp = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function ActivityLog() {
  const { t } = useTranslation()
  const query = useCaseDoc(ACTIVITY)
  const [text, setText] = useState("")
  const [kind, setKind] = useState<ActivityKind>("note")
  const [dateVal, setDateVal] = useState("")
  const [timeVal, setTimeVal] = useState("")

  const submit = () => {
    const d = new Date()
    if (dateVal) {
      const [y, m, day] = dateVal.split("-").map(Number)
      if (y && m && day) d.setFullYear(y, m - 1, day)
    }
    if (timeVal) {
      const [hh, mm] = timeVal.split(":").map(Number)
      d.setHours(hh ?? 0, mm ?? 0, 0, 0)
    }
    logActivity(text, kind, dateVal || timeVal ? d.toISOString() : undefined)
    setText("")
  }

  if (query.status !== "success") return <LoadState error={query.error} />
  const entries = query.data

  return (
    <div className="panel u-flex-1">
      <strong>{t("intel.activity.title")}</strong>
      <div className="activity-compose">
        <Select value={kind} options={ACTIVITY_KINDS} onChange={setKind} />
        <input
          className="activity-input"
          placeholder={t("intel.activity.placeholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button
          className={`icon-btn ${dateVal ? "on" : ""}`}
          title={t("intel.activity.setDate")}
          aria-pressed={!!dateVal}
          onClick={() => setDateVal((v) => (v ? "" : nowDate()))}
        >
          <Calendar size={13} />
        </button>
        <button
          className={`icon-btn ${timeVal ? "on" : ""}`}
          title={t("intel.activity.setTime")}
          aria-pressed={!!timeVal}
          onClick={() => setTimeVal((v) => (v ? "" : nowTime()))}
        >
          <Clock size={13} />
        </button>
        <button className="primary" onClick={submit}>
          {t("common.add")}
        </button>
      </div>
      {(dateVal || timeVal) && (
        <div className="activity-when">
          {dateVal && <input type="date" value={dateVal} onChange={(e) => setDateVal(e.target.value)} />}
          {timeVal && <input type="time" value={timeVal} onChange={(e) => setTimeVal(e.target.value)} />}
        </div>
      )}
      {entries.length === 0 && (
        <EmptyState icon={ScrollText} title={t("intel.activity.empty")} body={t("intel.activity.emptyBody")} />
      )}
      {entries.map((e) => (
        <div key={e.id} className="activity-row">
          <span className="mono hint activity-time">{localStamp(e.ts)}</span>
          <span className="tag">{e.kind}</span>
          <span className="u-flex-1">{e.text}</span>
          <button className="icon-btn" onClick={() => removeActivity(e.id)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}
