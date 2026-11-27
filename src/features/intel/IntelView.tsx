import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CredVault } from "./CredVault"
import { FindingsTable } from "./FindingsTable"
import { ActivityLog } from "./ActivityLog"
import type { ToastFn } from "../shell/Toast"

const TABS = ["creds", "findings", "activity"] as const

export default function IntelView({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<"creds" | "findings" | "activity">("creds")
  return (
    <div className="commands-view">
      <div className="cat-list">
        {TABS.map((k) => (
          <div key={k} className={`cat ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>
            {t(`intel.tabs.${k}`)}
          </div>
        ))}
      </div>
      {tab === "creds" ? <CredVault /> : tab === "findings" ? <FindingsTable onToast={onToast} /> : <ActivityLog />}
    </div>
  )
}
