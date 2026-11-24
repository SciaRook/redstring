import { useApp } from "../../store/app"
import { useTranslation } from "react-i18next"
import { bootStatus } from "./boot"

export default function BootScreen() {
  const { t } = useTranslation()
  const { boot, init } = useApp()
  const status = bootStatus(boot)
  if (!status) return null
  return (
    <div className="boot" role="status" aria-live="polite">
      <div className="boot-word"><span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String</div>
      {boot.phase === "error" ? (
        <>
          <div className="boot-status">{t("boot.error")}</div>
          <div className="boot-error">{boot.message}</div>
          <button className="boot-retry" onClick={() => void init()}>{t("boot.retry")}</button>
        </>
      ) : (
        <>
          <div className="boot-spinner" aria-hidden="true" />
          <div className="boot-status">{status.name ? t(status.key, { name: status.name }) : t(status.key)}</div>
        </>
      )}
    </div>
  )
}
