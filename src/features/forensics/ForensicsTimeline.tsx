import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { History, Trash2 } from "lucide-react"
import { useTimeline, TIMELINE_PHASES, type TimelinePhase, phaseLabel } from "../../store/timeline"
import { useCanvas } from "../../store/canvas"
import { isHostNode } from "../canvas/types"
import { EmptyState } from "../../lib/EmptyState"

const pad = (n: number) => String(n).padStart(2, "0")
const nowInput = () => {
  const d = new Date()
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}
// record datetime as UTC. The control may omit seconds.
const toIso = (v: string) => `${v.length === 16 ? `${v}:00` : v}Z`

export default function ForensicsTimeline() {
  const { t } = useTranslation()
  const { events, add, remove } = useTimeline()
  const { nodes } = useCanvas()
  const [when, setWhen] = useState(nowInput())
  const [system, setSystem] = useState("")
  const [event, setEvent] = useState("")
  const [source, setSource] = useState("")
  const [phase, setPhase] = useState<TimelinePhase>("execution")
  const [filter, setFilter] = useState<TimelinePhase | "all">("all")

  const systems = useMemo(() => {
    const names = nodes.filter(isHostNode).map((n) => n.data.hostname || n.data.ip || "").filter((s) => s !== "")
    return [...new Set(names)]
  }, [nodes])

  const submit = () => {
    if (!when || !event.trim()) return
    add({ when: toIso(when), system: system.trim(), event: event.trim(), source: source.trim(), phase })
    setEvent("")
    setSource("")
  }

  const shown = filter === "all" ? events : events.filter((e) => e.phase === filter)

  return (
    <div className="panel u-flex-1">
      <strong>{t("timeline.title")}</strong>

      <div className="timeline-compose">
        <input className="timeline-when" type="datetime-local" step={1} value={when} onChange={(e) => setWhen(e.target.value)} />
        <input list="timeline-systems" placeholder={t("timeline.system")} value={system} onChange={(e) => setSystem(e.target.value)} />
        <datalist id="timeline-systems">
          {systems.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <input
          className="timeline-event"
          placeholder={t("timeline.event")}
          value={event}
          onChange={(e) => setEvent(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <input placeholder={t("timeline.source")} value={source} onChange={(e) => setSource(e.target.value)} />
        <select value={phase} onChange={(e) => setPhase(e.target.value as TimelinePhase)}>
          {TIMELINE_PHASES.map((p) => (
            <option key={p} value={p}>
              {phaseLabel(p)}
            </option>
          ))}
        </select>
        <button className="primary" onClick={submit}>
          {t("common.add")}
        </button>
      </div>

      <div className="timeline-filter">
        <select value={filter} onChange={(e) => setFilter(e.target.value as TimelinePhase | "all")}>
          <option value="all">{t("timeline.allPhases")}</option>
          {TIMELINE_PHASES.map((p) => (
            <option key={p} value={p}>
              {phaseLabel(p)}
            </option>
          ))}
        </select>
      </div>

      {shown.length === 0 && <EmptyState icon={History} title={t("timeline.empty")} body={t("timeline.emptyBody")} />}

      {shown.map((e) => (
        <div key={e.id} className="timeline-row">
          <span className="mono hint timeline-when-col">{e.when.replace("T", " ").replace("Z", "")}</span>
          <span className="tag">{phaseLabel(e.phase)}</span>
          {e.system && <span className="timeline-system">{e.system}</span>}
          <span className="u-flex-1">{e.event}</span>
          {e.source && <span className="mono hint timeline-source">{e.source}</span>}
          <button className="icon-btn" onClick={() => remove(e.id)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}
