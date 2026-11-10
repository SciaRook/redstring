import { useMemo, useState } from "react"
import { useIntel } from "../../store/intel"
import { useActivity } from "../../store/activity"
import { useCanvas } from "../../store/canvas"
import {
  Credential,
  Finding,
  SEVERITIES,
  SECRET_TYPES,
  FINDING_STATUSES,
  SEVERITY_COLOR,
  newId,
} from "./types"
import { Plus, Trash2, Download } from "lucide-react"

function CredVault() {
  const { creds, setCreds } = useIntel()
  const { nodes } = useCanvas()
  const hosts = nodes.filter((n) => n.data.ip).map((n) => ({ ip: n.data.ip!, label: n.data.label }))

  const harvested = useMemo(() => {
    const out: Credential[] = []
    for (const n of nodes) {
      const d = n.data
      if (!d.user && !d.pass && !d.hash) continue
      out.push({
        id: `node-${n.id}`,
        username: d.user ?? "",
        secret: d.pass || d.hash || "",
        type: d.hash && !d.pass ? "hash" : "password",
        domain: d.domain ?? "",
        source: d.label,
        worksOn: d.ip ? [d.ip] : [],
        notes: "from canvas node",
      })
    }
    return out.filter((h) => !creds.some((c) => c.username === h.username && c.secret === h.secret))
  }, [nodes, creds])

  const up = (id: string, patch: Partial<Credential>) =>
    setCreds(creds.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  const toggleHost = (c: Credential, ip: string) => {
    const worksOn = c.worksOn.includes(ip) ? c.worksOn.filter((h) => h !== ip) : [...c.worksOn, ip]
    up(c.id, { worksOn })
  }

  return (
    <div className="panel" style={{ flex: 1 }}>
      <div className="row" style={{ alignItems: "center", marginBottom: "0.714rem" }}>
        <strong style={{ flex: 1 }}>Credential vault</strong>
        <button
          className="primary"
          style={{ flex: "none" }}
          onClick={() =>
            setCreds([
              { id: newId("c"), username: "", secret: "", type: "password", domain: "", source: "", worksOn: [], notes: "" },
              ...creds,
            ])
          }
        >
          <Plus size={13} /> Add credential
        </button>
      </div>

      <table className="preview" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {["User", "Secret", "Type", "Domain", "Source", "Works on", ""].map((h) => (
              <th key={h} style={{ textAlign: "left", fontSize: "0.786rem", color: "var(--text-dim)", padding: "0.357rem" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {creds.map((c) => (
            <tr key={c.id} style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "0.286rem" }}>
                <input className="mono" style={{ width: "7.857rem" }} value={c.username} onChange={(e) => up(c.id, { username: e.target.value })} />
              </td>
              <td style={{ padding: "0.286rem" }}>
                <input className="mono" style={{ width: "12.143rem" }} value={c.secret} onChange={(e) => up(c.id, { secret: e.target.value })} />
              </td>
              <td style={{ padding: "0.286rem" }}>
                <select value={c.type} onChange={(e) => up(c.id, { type: e.target.value as Credential["type"] })}>
                  {SECRET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </td>
              <td style={{ padding: "0.286rem" }}>
                <input className="mono" style={{ width: "6.429rem" }} value={c.domain} onChange={(e) => up(c.id, { domain: e.target.value })} />
              </td>
              <td style={{ padding: "0.286rem" }}>
                <input style={{ width: "7.857rem" }} value={c.source} onChange={(e) => up(c.id, { source: e.target.value })} />
              </td>
              <td style={{ padding: "0.286rem" }}>
                <div style={{ display: "flex", gap: "0.286rem", flexWrap: "wrap", maxWidth: "15.714rem" }}>
                  {hosts.map((h) => (
                    <span
                      key={h.ip}
                      className={`chip ${c.worksOn.includes(h.ip) ? "on" : ""}`}
                      title={h.label}
                      onClick={() => toggleHost(c, h.ip)}
                    >
                      {h.ip}
                    </span>
                  ))}
                </div>
              </td>
              <td style={{ padding: "0.286rem" }}>
                <button className="icon-btn" onClick={() => setCreds(creds.filter((x) => x.id !== c.id))}>
                  <Trash2 size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {harvested.length > 0 && (
        <>
          <div className="sidebar-section" style={{ padding: "1.143rem 0 0.429rem" }}>From canvas nodes</div>
          {harvested.map((h) => (
            <div key={h.id} className="row" style={{ alignItems: "center", marginBottom: "0.286rem" }}>
              <span className="mono" style={{ flex: 1 }}>
                {h.domain ? `${h.domain}\\` : ""}
                {h.username || "(no user)"} : {h.secret} <span className="tag">{h.source}</span>
              </span>
              <button
                className="icon-btn"
                style={{ flex: "none" }}
                onClick={() => setCreds([{ ...h, id: newId("c") }, ...creds])}
              >
                <Download size={13} /> Add to vault
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function FindingsTable() {
  const { findings, setFindings } = useIntel()
  const { nodes } = useCanvas()
  const hosts = nodes.filter((n) => n.data.ip || n.data.hostname).map((n) => n.data.hostname || n.data.ip!)
  const up = (id: string, patch: Partial<Finding>) =>
    setFindings(findings.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  const sorted = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))

  return (
    <div className="panel" style={{ flex: 1 }}>
      <div className="row" style={{ alignItems: "center", marginBottom: "0.714rem" }}>
        <strong style={{ flex: 1 }}>Findings</strong>
        <button
          className="primary"
          style={{ flex: "none" }}
          onClick={() =>
            setFindings([
              { id: newId("f"), title: "", severity: "medium", host: "", status: "open", description: "" },
              ...findings,
            ])
          }
        >
          <Plus size={13} /> Add finding
        </button>
      </div>
      {sorted.map((f) => (
        <div key={f.id} className="rule-card">
          <div className="rule-head">
            <span className="ring" style={{ background: SEVERITY_COLOR[f.severity] }} />
            <input
              style={{ flex: 1, border: "none", background: "transparent", fontWeight: 600 }}
              placeholder="Finding title"
              value={f.title}
              onChange={(e) => up(f.id, { title: e.target.value })}
            />
            <select value={f.severity} onChange={(e) => up(f.id, { severity: e.target.value as Finding["severity"] })}>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select value={f.status} onChange={(e) => up(f.id, { status: e.target.value as Finding["status"] })}>
              {FINDING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              list="intel-hosts"
              style={{ width: "9.286rem" }}
              placeholder="host"
              value={f.host}
              onChange={(e) => up(f.id, { host: e.target.value })}
            />
            <button className="icon-btn" style={{ flex: "none" }} onClick={() => setFindings(findings.filter((x) => x.id !== f.id))}>
              <Trash2 size={13} />
            </button>
          </div>
          <div className="rule-body">
            <textarea
              rows={3}
              placeholder="Description, impact and steps"
              value={f.description}
              onChange={(e) => up(f.id, { description: e.target.value })}
            />
          </div>
        </div>
      ))}
      <datalist id="intel-hosts">
        {hosts.map((h) => (
          <option key={h} value={h} />
        ))}
      </datalist>
    </div>
  )
}

function ActivityLog() {
  const { entries, add, remove } = useActivity()
  const [text, setText] = useState("")
  const [kind, setKind] = useState("note")
  const submit = () => {
    add(text, kind)
    setText("")
  }
  return (
    <div className="panel" style={{ flex: 1 }}>
      <strong>Activity log</strong>
      <div className="row" style={{ margin: "0.714rem 0" }}>
        <select style={{ flex: "none", width: "7.857rem" }} value={kind} onChange={(e) => setKind(e.target.value)}>
          {["note", "command", "cred", "flag", "exploit"].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          style={{ flex: 1 }}
          placeholder="Log a step, then Enter"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button className="primary" style={{ flex: "none" }} onClick={submit}>
          Add
        </button>
      </div>
      {entries.length === 0 && <div className="hint">Nothing logged yet.</div>}
      {entries.map((e) => (
        <div key={e.ts} className="row" style={{ alignItems: "baseline", padding: "0.214rem 0", borderTop: "1px solid var(--bg-2)" }}>
          <span className="mono hint" style={{ flex: "none", width: "10rem" }}>
            {e.ts.replace("T", " ").slice(5, 19)}
          </span>
          <span className="tag" style={{ flex: "none" }}>
            {e.kind}
          </span>
          <span style={{ flex: 1 }}>{e.text}</span>
          <button className="icon-btn" style={{ flex: "none" }} onClick={() => remove(e.ts)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default function IntelView() {
  const [tab, setTab] = useState<"creds" | "findings" | "activity">("creds")
  return (
    <div className="commands-view">
      <div className="cat-list">
        <div className={`cat ${tab === "creds" ? "on" : ""}`} onClick={() => setTab("creds")}>
          Credentials
        </div>
        <div className={`cat ${tab === "findings" ? "on" : ""}`} onClick={() => setTab("findings")}>
          Findings
        </div>
        <div className={`cat ${tab === "activity" ? "on" : ""}`} onClick={() => setTab("activity")}>
          Activity log
        </div>
      </div>
      {tab === "creds" ? <CredVault /> : tab === "findings" ? <FindingsTable /> : <ActivityLog />}
    </div>
  )
}
