import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event"
import { useTranslation } from "react-i18next";
import { useApp } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useIntel } from "../../store/intel";
import { FileText, Server, AlertTriangle, KeyRound, RefreshCw } from "lucide-react";

interface SyncStats {
  indexed: number
  removed: number
}

export default function StatusBar() {
  const { t } = useTranslation()
  const current = useApp((s) => s.current)
  const settings = useApp((s) => s.settings)
  const env = useApp((s) => s.env)
  const dirty = useApp((s) => s.dirty)
  const nodes = useCanvas((s) => s.nodes)
  const findings = useIntel((s) => s.findings)
  const creds = useIntel((s) => s.creds)
  const [indexMsg, setIndexMsg] = useState("")

  useEffect(() => {
    let uns: Array<() => void> = []
    let timer: number | undefined
    void listen("index-start", () => {
      if (timer) window.clearTimeout(timer)
      setIndexMsg(t("status.indexing"))
    }).then((f) => uns.push(f))
    void listen<SyncStats>("index-updated", (e) => {
      setIndexMsg(t("status.indexed", { n: e.payload.indexed }))
      if (timer) window.clearTimeout(timer)
      timer = window.setTimeout(() => setIndexMsg(""), 4000)
    }).then((f) => uns.push(f))
    return () => {
      if (timer) window.clearTimeout(timer)
      uns.forEach((u) => u())
    }
  }, [t])

  const hosts = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type)).length

  return (
    <footer className="statusbar">
      {current ? (
        <>
          <span className="st-item st-strong">{current.meta.name}</span>
          <span className="st-item st-dim">{current.meta.kind}</span>
          <span className="st-sep" />
          <span className="st-item" title={t("views.note")}><FileText size={12} /> {current.notes.length}</span>
          <span className="st-item" title={t("status.hosts")}><Server size={12} /> {hosts}</span>
          <span className="st-item" title={t("status.findings")}><AlertTriangle size={12} /> {findings.length}</span>
          <span className="st-item" title={t("status.creds")}><KeyRound size={12} /> {creds.length}</span>
        </>  
      ) : (
        <span className="st-item st-dim">{t("status.noCase")}</span>
      )}
      <span className="st-spacer" />
      {settings && !env?.vaultExists && (
        <span className="st-item st-warn" title={t("status.noVaultHint")}>
          <AlertTriangle size={12} /> {t("status.noVault")}
        </span>
      )}
      {dirty.size > 0 && <span className="st-item st-dim">{t("status.unsaved", { n: dirty.size })}</span>}
      {indexMsg && (
        <span className="st-item st-dim"><RefreshCw size={12} /> {indexMsg}</span>
      )}
    </footer>
  )
}
