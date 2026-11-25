import { useState, type ChangeEvent } from "react"
import { useTranslation } from "react-i18next"
import { Package, Plus, Trash2 } from "lucide-react"
import { useCustody } from "../../store/custody"
import type { CustodyItem } from "../../lib/api"
import { EmptyState } from "../../lib/EmptyState"

export default function EvidenceRegister() {
  const { t } = useTranslation()
  const { items, add } = useCustody()

  return (
    <div className="panel u-flex-1">
      <div className="evidence-head">
        <strong>{t("custody.title")}</strong>
        <button className="primary" onClick={add}>
          <Plus size={13} /> {t("custody.add")}
        </button>
      </div>

      {items.length === 0 && <EmptyState icon={Package} title={t("custody.empty")} body={t("custody.emptyBody")} />}

      {items.map((item) => (
        <EvidenceCard key={item.id} item={item} />
      ))}
    </div>
  )
}

function EvidenceCard({ item }: { item: CustodyItem }) {
  const { t } = useTranslation()
  const { update, remove } = useCustody()
  const [draft, setDraft] = useState(item)

  // Edit shared props for each text field locally. Persist changed card on blur
  const field = (key: keyof Omit<CustodyItem, "id">) => ({
    value: draft[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: e.target.value }),
    onBlur: () => {
      if (draft[key] !== item[key]) update(item.id, draft)
    },
  })

  return (
    <div className="evidence-card">
      <div className="evidence-grid">
        <label>
          {t("custody.exhibit")}
          <input {...field("exhibit")} />
        </label>
        <label>
          {t("custody.description")}
          <input {...field("description")} />
        </label>
        <label>
          {t("custody.source")}
          <input {...field("source")} />
        </label>
        <label>
          {t("custody.acquiredAt")}
          <input type="datetime-local" step={1} {...field("acquiredAt")} />
        </label>
        <label>
          {t("custody.acquiredBy")}
          <input {...field("acquiredBy")} />
        </label>
        <label>
          {t("custody.hash")}
          <input className="mono" {...field("hash")} />
        </label>
        <label>
          {t("custody.storage")}
          <input {...field("storage")} />
        </label>
        <label>
          {t("custody.notes")}
          <input {...field("notes")} />
        </label>
      </div>
      <button className="icon-btn evidence-del" onClick={() => remove(item.id)}>
        <Trash2 size={12} />
      </button>
    </div>
  )
}
