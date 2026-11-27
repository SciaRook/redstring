import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Target, Star, Trash2 } from "lucide-react"
import { addObjective, removeObjective, updateObjective, OBJECTIVE_STATUSES, statusLabel } from "../../store/objectives"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { OBJECTIVES } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import type { Objective } from "../../lib/api"
import { EmptyState } from "../../lib/EmptyState"
import { Select } from "../../lib/Select"

export default function ObjectivesBoard() {
  const { t } = useTranslation()
  const query = useCaseDoc(OBJECTIVES)
  const [title, setTitle] = useState("")

  const submit = () => {
    addObjective(title)
    setTitle("")
  }

  if (query.status !== "success") return <LoadState error={query.error} />
  const objectives = query.data

  return (
    <div className="panel u-flex-1">
      <strong>{t("objectives.title")}</strong>

      <div className="obj-compose">
        <input
          placeholder={t("objectives.placeholder")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button className="primary" onClick={submit}>
          {t("common.add")}
        </button>
      </div>

      {objectives.length === 0 && <EmptyState icon={Target} title={t("objectives.empty")} body={t("objectives.emptyBody")} />}

      {objectives.length > 0 && (
        <div className="obj-board">
          {OBJECTIVE_STATUSES.map((status) => {
            const column = objectives.filter((o) => o.status === status)
            return (
              <div key={status} className="obj-col">
                <div className="obj-col-head">
                  {statusLabel(status)} <span className="hint">{column.length}</span>
                </div>
                {column.map((o) => (
                  <ObjectiveCard key={o.id} objective={o} />
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ObjectiveCard({ objective }: { objective: Objective }) {
  const { t } = useTranslation()
  const [notes, setNotes] = useState(objective.notes)

  return (
    <div className={`obj-card ${objective.primary ? "primary" : ""}`}>
      <div className="obj-card-head">
        <button
          className="icon-btn obj-star"
          title={t("objectives.primary")}
          aria-pressed={objective.primary}
          onClick={() => updateObjective(objective.id, { primary: !objective.primary })}
        >
          <Star size={13} fill={objective.primary ? "currentColor" : "none"} />
        </button>
        <span className="u-flex-1">{objective.title}</span>
        <button className="icon-btn" onClick={() => removeObjective(objective.id)}>
          <Trash2 size={12} />
        </button>
      </div>
      <Select
        value={objective.status}
        options={OBJECTIVE_STATUSES}
        optionLabel={statusLabel}
        onChange={(status) => updateObjective(objective.id, { status })}
      />
      <input
        className="obj-notes"
        placeholder={t("objectives.notes")}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== objective.notes && updateObjective(objective.id, { notes })}
      />
    </div>
  )
}
