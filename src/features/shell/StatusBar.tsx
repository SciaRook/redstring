import { useEffect, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event"
import { useTranslation } from "react-i18next";
import { useApp } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { isHostNode } from "../canvas/nodeData";
import { useCaseDoc } from "../../lib/caseData/caseDoc";
import { CREDENTIALS, FINDINGS } from "../../lib/caseData/docs";
import { useSaveFailures } from "../../lib/caseData/saveFailures";
import { FileText, Server, AlertTriangle, KeyRound, RefreshCw, CircleAlert } from "lucide-react";

interface SyncStats {
  indexed: number
  removed: number
}

export default function StatusBar() {
  const { t } = useTranslation()
  const current = useApp((s) => s.current)
  const dirty = useApp((s) => s.dirty)
  const nodes = useCanvas((s) => s.nodes)
  const findings = useCaseDoc(FINDINGS).data ?? []
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const failures = useSaveFailures((s) => s.failures).filter((f) => f.caseName === current?.meta.name)
  const [indexMsg, setIndexMsg] = useState("")

  useEffect(() => {
    let active = true
    const unsubscribers: UnlistenFn[] = []
    let clearTimer: number | undefined
    // A listen() promise can resolve after this effect is torn down
    // Its unlistener gets applied immediately in that case to prevent leaks
    const track = (pending: Promise<UnlistenFn>) => {
      void pending.then((unsubscribe) => {
        if (active) unsubscribers.push(unsubscribe)
        else unsubscribe()
      })
    }
    track(
      listen("index-start", () => {
        if (clearTimer) window.clearTimeout(clearTimer)
        setIndexMsg(t("status.indexing"))
      }),
    )
    track(
      listen<SyncStats>("index-updated", (e) => {
        setIndexMsg(t("status.indexed", { n: e.payload.indexed }))
        if (clearTimer) window.clearTimeout(clearTimer)
        clearTimer = window.setTimeout(() => setIndexMsg(""), 4000)
      }),
    )
    return () => {
      active = false
      if (clearTimer) window.clearTimeout(clearTimer)
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [t])

  const hosts = nodes.filter(isHostNode).length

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
      {failures.length > 0 && (
        <span className="st-item st-warn" title={failures.map((f) => f.message).join("\n")}>
          <CircleAlert size={12} /> {t("status.notSaved", { parts: failures.map((f) => t(`caseParts.${f.part}`)).join(", ") })}
        </span>
      )}
      {dirty.size > 0 && <span className="st-item st-dim">{t("status.unsaved", { n: dirty.size })}</span>}
      {indexMsg && (
        <span className="st-item st-dim"><RefreshCw size={12} /> {indexMsg}</span>
      )}
    </footer>
  )
}
