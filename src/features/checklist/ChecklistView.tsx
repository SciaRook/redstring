import { useTranslation } from "react-i18next"
import { ListChecks } from "lucide-react"
import { useApp } from "../../store/app"
import { useChecklist } from "../../store/checklist"
import { checklistFor } from "../../lib/checklists"
import { EmptyState } from "../../lib/EmptyState"

export default function ChecklistView() {
  const { t } = useTranslation()
  const { current } = useApp()
  const { done, toggle } = useChecklist()
  const groups = checklistFor(current?.meta.kind ?? "generic")

  if (groups.length === 0) {
    return (
      <div className="panel u-flex-1">
        <EmptyState icon={ListChecks} title={t("checklist.empty")} body={t("checklist.emptyBody")} />
      </div>
    )
  }

  const all = groups.flatMap((g) => g.items)
  const doneCount = all.filter((i) => done.includes(i.id)).length

  return (
    <div className="panel u-flex-1">
      <div className="checklist-head">
        <strong>{t("checklist.title")}</strong>
        <span className="hint">
          {doneCount}/{all.length}
        </span>
      </div>
      {groups.map((g) => (
        <div key={g.title} className="checklist-group">
          <div className="checklist-group-head">{g.title}</div>
          {g.items.map((item) => (
            <label key={item.id} className="checklist-item">
              <input type="checkbox" checked={done.includes(item.id)} onChange={() => toggle(item.id)} />
              <span className={done.includes(item.id) ? "checklist-done" : ""}>{item.label}</span>
            </label>
          ))}
        </div>
      ))}
    </div>
  )
}
