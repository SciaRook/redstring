import { useTranslation } from "react-i18next"
import { ChevronDown, X } from "lucide-react"
import type { Cover } from "../../lib/api"

interface CoverFormProps {
  cover: Cover
  onChange: (patch: Partial<Cover>) => void
  onPickLogo: (file: File) => void
}

export function CoverForm({ cover, onChange, onPickLogo }: CoverFormProps) {
  const { t } = useTranslation()
  return (
    <details className="cover-bar">
      <summary className="cover-summary">
        <ChevronDown size={14} className="cover-chevron" />
        <span className="cover-label">{t("report.cover")}</span>
        <label className="cover-switch" onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={cover.on} onChange={(e) => onChange({ on: e.target.checked })} />
          {cover.on ? t("common.on") : t("common.off")}
        </label>
      </summary>
      <div className="cover-form">
        <div className="field">
          <label>{t("report.classification")}</label>
          <input value={cover.classification} onChange={(e) => onChange({ classification: e.target.value })} />
        </div>
        <div className="field">
          <label>{t("report.subtitle")}</label>
          <input value={cover.subtitle} onChange={(e) => onChange({ subtitle: e.target.value })} />
        </div>
        <div className="field">
          <label>{t("report.logo")}</label>
          <div className="cover-logo-row">
            <label className="cover-logo-btn">
              {cover.logo ? t("report.logoChange") : t("report.logoAdd")}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onPickLogo(f)
                  e.target.value = ""
                }}
              />
            </label>
            {cover.logo && (
              <button className="icon-btn" title={t("common.clear")} onClick={() => onChange({ logo: "" })}>
                <X size={13} />
              </button>
            )}
          </div>
          {cover.logo && <span className="cover-logo-name mono">{cover.logo}</span>}
        </div>
      </div>
    </details>
  )
}
