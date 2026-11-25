import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { isMachineNode } from "../canvas/nodeData"
import { useActivity } from "../../store/activity"
import { render, encode, Encoding, Context } from "../../lib/template"
import { GROUPS, Group, Platform, Payload, PAYLOADS } from "./payloads"
import { Copy, FileDown, Search } from "lucide-react"
import { ToastFn } from "../shell/Toast"
import { usePersistentState } from "../../lib/usePersistentState"
import { Select } from "../../lib/Select"

const SCROLL_KEY = "rs.payloads.scroll"

const ENCODINGS: readonly Encoding[] = ["raw", "b64", "pwsh_b64", "url", "doubleurl", "hex"]
const ENCODING_LABELS: Record<Encoding, string> = {
  raw: "raw",
  b64: "base64",
  pwsh_b64: "pwsh -enc",
  url: "url",
  doubleurl: "double url",
  hex: "hex \\x",
}

const PLATFORMS: (Platform | "all")[] = ["all", "linux", "windows"]

export function insertIntoNote(text: string) {
  window.dispatchEvent(new CustomEvent("redstring:insert", { detail: text }))
}

export default function PayloadGenerator({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const { settings, activeTab, tabs } = useApp()
  const { nodes } = useCanvas()
  const attacker = nodes.filter(isMachineNode).find((n) => n.data.role === "attacker" && n.data.ip)
  const [lhost, setLhost] = useState(attacker?.data.ip || settings?.lhost || "")
  const [lport, setLport] = useState(settings?.lport || "4444")
  const [group, setGroup] = usePersistentState<Group | "all">("rs.payloads.group", "reverse")
  const [platform, setPlatform] = useState<Platform | "all">("all")
  const [enc, setEnc] = useState<Encoding>("raw")
  const [query, setQuery] = useState("")
  const panelRef = useRef<HTMLDivElement>(null)

  // Restore the payload list scroll position across tab switches.
  useEffect(() => {
    const el = panelRef.current
    if (!el) return
    try {
      el.scrollTop = Number(localStorage.getItem(SCROLL_KEY) ?? 0)
    } catch {
      // ignore storage failures
    }
  }, [])
  const payloads = PAYLOADS

  const ctx: Context = useMemo(
    () => ({ inputs: { lhost, lport }, roles: {}, vars: {}, settings: { lhost, lport } }),
    [lhost, lport]
  )

  const activeIsNote = tabs.find((t) => t.id === activeTab)?.kind === "note"

  const list = payloads.filter((p) => {
    if (group !== "all" && p.group !== group) return false
    if (platform !== "all" && p.platform !== "any" && p.platform !== platform) return false
    if (query && !(`${p.label} ${p.template}`.toLowerCase().includes(query.toLowerCase()))) return false
    return true
  })

  const out = (p: Payload) => {
    const text = render(p.template, ctx).text
    return p.encodable && enc !== "raw" ? encode(text, enc) : text
  }

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text)
    onToast(t("payloads.copied"))
  }

  const logUse = (label: string) => {
    const text = t("intel.activity.usedPayload", { title: label })
    const { entries, add } = useActivity.getState()
    if (entries[0]?.kind === "payload" && entries[0]?.text === text) return
    add(text, "payload")
  }

  return (
    <div className="commands-view">
      <div className="cat-list">
        <div className={`cat ${group === "all" ? "on" : ""}`} onClick={() => setGroup("all")}>
          <span>{t("payloads.all")}</span>
          <span className="tag">{payloads.length}</span>
        </div>
        {GROUPS.map((g) => (
          <div key={g.id} className={`cat ${group === g.id ? "on" : ""}`} onClick={() => setGroup(g.id)}>
            <span>{g.label}</span>
            <span className="tag">{payloads.filter((p) => p.group === g.id).length}</span>
          </div>
        ))}
      </div>
      <div className="main u-flex-1">
        <div className="toolbar">
          <div className="field">
            <label>{t("payloads.lhost")}</label>
            <input className="mono lhost-input" value={lhost} onChange={(e) => setLhost(e.target.value)} />
          </div>
          <div className="field">
            <label>{t("payloads.lport")}</label>
            <input className="mono lport-input" value={lport} onChange={(e) => setLport(e.target.value)} />
          </div>
          <div className="field">
            <label>{t("payloads.encoding")}</label>
            <Select value={enc} options={ENCODINGS} optionLabel={(encoding) => ENCODING_LABELS[encoding]} onChange={setEnc} />
          </div>
          <div className="field">
            <label>{t("payloads.platform")}</label>
            <Select value={platform} options={PLATFORMS} onChange={setPlatform} />
          </div>
          <span className="spacer" />
          <div className="toolbar-search">
            <Search size={13} />
            <input placeholder={t("payloads.filter")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div
          className="panel u-flex-1"
          ref={panelRef}
          onScroll={() => {
            try {
              localStorage.setItem(SCROLL_KEY, String(panelRef.current?.scrollTop ?? 0))
            } catch {
              // ignore storage failures
            }
          }}
        >
          {attacker && <div className="hint payload-note">{t("payloads.prefill", { label: attacker.data.label })}</div>}
          {list.map((p) => {
            const text = out(p)
            return (
              <div key={p.id} className="rule-card">
                <div className="rule-head">
                  <span className="title">{p.label}</span>
                  <span className="tag">{p.platform}</span>
                  {p.encodable && enc !== "raw" && <span className="tag user">{enc}</span>}
                  <span className="spacer" />
                  <button className="icon-btn" onClick={() => copy(text)}>
                    <Copy size={12} /> {t("payloads.copy")}
                  </button>
                  {activeIsNote && (
                    <button
                      className="icon-btn"
                      onClick={() => {
                        insertIntoNote("```\n" + text + "\n```\n")
                        onToast(t("payloads.inserted"))
                        logUse(p.label)
                      }}
                    >
                      <FileDown size={12} /> {t("payloads.insert")}
                    </button>
                  )}
                </div>
                <div className="rule-body">
                  <div className="cmd-line">{text}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
