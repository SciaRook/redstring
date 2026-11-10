import { useMemo, useState } from "react"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { render, encode, Encoding, Context } from "../../lib/template"
import { PAYLOADS, GROUPS, Group, Platform } from "./payloads"
import { Copy, FileDown, Search } from "lucide-react"

const ENCODINGS: { id: Encoding; label: string }[] = [
  { id: "raw", label: "raw" },
  { id: "b64", label: "base64" },
  { id: "pwsh_b64", label: "pwsh -enc" },
  { id: "url", label: "url" },
  { id: "doubleurl", label: "double url" },
]

const PLATFORMS: (Platform | "all")[] = ["all", "linux", "windows"]

export function insertIntoNote(text: string) {
  window.dispatchEvent(new CustomEvent("redstring:insert", { detail: text }))
}

export default function PayloadGenerator({ onToast }: { onToast: (m: string) => void }) {
  const { settings, activeTab, tabs } = useApp()
  const { nodes } = useCanvas()
  const attacker = nodes.find((n) => n.data.role === "attacker" && n.data.ip)
  const [lhost, setLhost] = useState(attacker?.data.ip || settings?.lhost || "")
  const [lport, setLport] = useState(settings?.lport || "4444")
  const [group, setGroup] = useState<Group | "all">("reverse")
  const [platform, setPlatform] = useState<Platform | "all">("all")
  const [enc, setEnc] = useState<Encoding>("raw")
  const [query, setQuery] = useState("")

  const ctx: Context = useMemo(
    () => ({ inputs: { lhost, lport }, roles: {}, vars: {}, settings: { lhost, lport } }),
    [lhost, lport]
  )

  const activeIsNote = tabs.find((t) => t.id === activeTab)?.kind === "note"

  const list = PAYLOADS.filter((p) => {
    if (group !== "all" && p.group !== group) return false
    if (platform !== "all" && p.platform !== "any" && p.platform !== platform) return false
    if (query && !(`${p.label} ${p.template}`.toLowerCase().includes(query.toLowerCase()))) return false
    return true
  })

  const out = (p: (typeof PAYLOADS)[number]) => {
    const text = render(p.template, ctx).text
    return p.encodable && enc !== "raw" ? encode(text, enc) : text
  }

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text)
    onToast("Copied")
  }

  return (
    <div className="commands-view">
      <div className="cat-list">
        <div className={`cat ${group === "all" ? "on" : ""}`} onClick={() => setGroup("all")}>
          <span>All</span>
          <span className="tag">{PAYLOADS.length}</span>
        </div>
        {GROUPS.map((g) => (
          <div key={g.id} className={`cat ${group === g.id ? "on" : ""}`} onClick={() => setGroup(g.id)}>
            <span>{g.label}</span>
            <span className="tag">{PAYLOADS.filter((p) => p.group === g.id).length}</span>
          </div>
        ))}
      </div>
      <div className="main" style={{ flex: 1 }}>
        <div className="toolbar">
          <div className="field" style={{ flex: "none" }}>
            <label>LHOST</label>
            <input className="mono" style={{ width: "10.714rem" }} value={lhost} onChange={(e) => setLhost(e.target.value)} />
          </div>
          <div className="field" style={{ flex: "none" }}>
            <label>LPORT</label>
            <input className="mono" style={{ width: "6.429rem" }} value={lport} onChange={(e) => setLport(e.target.value)} />
          </div>
          <div className="field" style={{ flex: "none" }}>
            <label>Encoding (reverse shells)</label>
            <select value={enc} onChange={(e) => setEnc(e.target.value as Encoding)}>
              {ENCODINGS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ flex: "none" }}>
            <label>Platform</label>
            <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform | "all")}>
              {PLATFORMS.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
          <span className="spacer" />
          <div style={{ position: "relative" }}>
            <Search size={13} style={{ position: "absolute", left: "0.571rem", top: "0.643rem", color: "var(--text-dim)" }} />
            <input style={{ paddingLeft: "1.857rem" }} placeholder="Filter" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="panel" style={{ flex: 1 }}>
          {attacker && <div className="hint" style={{ marginBottom: "0.571rem" }}>LHOST prefilled from attacker node {attacker.data.label}</div>}
          {list.map((p) => {
            const text = out(p)
            return (
              <div key={p.id} className="rule-card">
                <div className="rule-head">
                  <span className="title">{p.label}</span>
                  <span className="tag">{p.platform}</span>
                  {p.encodable && enc !== "raw" && <span className="tag user">{enc}</span>}
                  <span className="spacer" />
                  <button className="icon-btn" style={{ padding: "0.143rem 0.429rem" }} onClick={() => copy(text)}>
                    <Copy size={12} /> Copy
                  </button>
                  {activeIsNote && (
                    <button
                      className="icon-btn"
                      style={{ padding: "0.143rem 0.429rem" }}
                      onClick={() => {
                        insertIntoNote("```\n" + text + "\n```\n")
                        onToast("Inserted into note")
                      }}
                    >
                      <FileDown size={12} /> Insert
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
