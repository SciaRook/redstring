import { useTranslation } from "react-i18next"

// Shown in place of a view while its part of the case loads, or after it failed to
export function LoadState({ error }: { error: Error | null }) {
  const { t } = useTranslation()
  if (error) {
    return (
      <div className="panel">
        <div className="pill warn">{t("common.loadFailed", { message: error.message })}</div>
      </div>
    )
  }
  return <div className="panel hint">{t("common.loading")}</div>
}
