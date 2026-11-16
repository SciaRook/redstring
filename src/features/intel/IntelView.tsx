import { Fragment, useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { api, FindingTemplate } from "../../lib/api"
import { useIntel } from "../../store/intel"
import { useActivity } from "../../store/activity"
import { useCanvas } from "../../store/canvas"
import {
  Credential,
  Finding,
  EvidenceItem,
  Severity,
  SEVERITIES,
  SECRET_TYPES,
  FINDING_STATUSES,
  SEVERITY_COLOR,
  HASH_FORMATS,
  newId,
} from "./types"
import { CVSS_METRICS, DEFAULT_CVSS, CvssMetrics, baseScore, buildVector, cvssRating, parseVector } from "../../lib/cvss"
import { useApp, resolveImage, storageBase } from "../../store/app"
import { convertFileSrc } from "@tauri-apps/api/core"
import { Plus, Trash2, Download, X, ChevronDown } from "lucide-react"

const ACTIVITY_KINDS = ["note", "command", "cred", "flag", "exploit"]
const CRED_COLS = ["user", "secret", "type", "domain", "source", "worksOn"]
const TABS = ["creds", "findings", "activity"] as const

function CredVault() {
  const { t } = useTranslation()
  const { creds, setCreds } = useIntel()
  const { nodes } = useCanvas()
  const hosts = nodes.filter((n) => n.data.ip).map((n) => ({ ip: n.data.ip!, label: n.data.label }))
  const [open, setOpen] = useState<string | null>(null)
  const hashCreds = creds.filter((c) => c.type === "hash")
  const credLabel = (c: Credential) => `${c.domain ? `${c.domain}\\` : ""}${c.username || t("intel.creds.noUser")}`

  const addCracked = (hash: Credential) => {
    const id = newId("c")
    setCreds([
      {
        id,
        username: hash.username,
        secret: "",
        type: "password",
        domain: hash.domain,
        source: hash.source,
        worksOn: hash.worksOn,
        notes: "",
        crackedFrom: hash.id,
        capturedVia: "cracked",
      },
      ...creds,
    ])
    setOpen(id)
  }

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
      <div className="surface-head">
        <strong>{t("intel.creds.title")}</strong>
        <span className="spacer" />
        <button
          className="primary"
          onClick={() =>
            setCreds([
              { id: newId("c"), username: "", secret: "", type: "password", domain: "", source: "", worksOn: [], notes: "" },
              ...creds,
            ])
          }
        >
          <Plus size={13} /> {t("intel.creds.add")}
        </button>
      </div>

      <table className="data-table cred-table">
        <thead>
          <tr>
            {CRED_COLS.map((c) => (
              <th key={c}>{t(`intel.creds.col.${c}`)}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {creds.map((c) => (
            <Fragment key={c.id}>
            <tr>
              <td>
                <input className="mono" value={c.username} onChange={(e) => up(c.id, { username: e.target.value })} />
              </td>
              <td>
                <input className="mono cred-secret" value={c.secret} onChange={(e) => up(c.id, { secret: e.target.value })} />
              </td>
              <td>
                <select value={c.type} onChange={(e) => up(c.id, { type: e.target.value as Credential["type"] })}>
                  {SECRET_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {c.crackedFrom && <span className="tag cracked-tag" title={t("intel.creds.crackedFromTip")}>{t("intel.creds.crackedTag")}</span>}
              </td>
              <td>
                <input className="mono" value={c.domain} onChange={(e) => up(c.id, { domain: e.target.value })} />
              </td>
              <td>
                <input value={c.source} onChange={(e) => up(c.id, { source: e.target.value })} />
              </td>
              <td>
                <div className="cred-hosts">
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
              <td className="cred-actions-cell">
                <button
                  className={`icon-btn cred-expand ${open === c.id ? "on" : ""}`}
                  title={t("intel.creds.details")}
                  onClick={() => setOpen(open === c.id ? null : c.id)}
                >
                  <ChevronDown size={13} />
                </button>
                <button className="icon-btn" onClick={() => setCreds(creds.filter((x) => x.id !== c.id))}>
                  <Trash2 size={13} />
                </button>
              </td>
            </tr>
            {open === c.id && (
              <tr className="cred-detail">
                <td colSpan={CRED_COLS.length + 1}>
                  <div className="cred-detail-grid">
                    {c.type === "hash" && (
                      <div className="field">
                        <label>{t("intel.creds.hashFormat")}</label>
                        <select
                          value={c.hashFormat ?? ""}
                          onChange={(e) => up(c.id, { hashFormat: (e.target.value || undefined) as Credential["hashFormat"] })}
                        >
                          <option value="">{t("intel.creds.hashFormatNone")}</option>
                          {HASH_FORMATS.map((h) => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {c.type === "password" && (
                      <div className="field">
                        <label>{t("intel.creds.crackedFrom")}</label>
                        <select
                          value={c.crackedFrom ?? ""}
                          onChange={(e) => up(c.id, { crackedFrom: e.target.value || undefined })}
                        >
                          <option value="">{t("intel.creds.crackedFromNone")}</option>
                          {hashCreds
                            .filter((h) => h.id !== c.id)
                            .map((h) => (
                              <option key={h.id} value={h.id}>{credLabel(h)}</option>
                            ))}
                        </select>
                      </div>
                    )}
                    <div className="field">
                      <label>{t("intel.creds.capturedVia")}</label>
                      <input
                        value={c.capturedVia ?? ""}
                        placeholder={t("intel.creds.capturedViaPlaceholder")}
                        onChange={(e) => up(c.id, { capturedVia: e.target.value || undefined })}
                      />
                    </div>
                    <div className="field">
                      <label>{t("intel.creds.capturedAt")}</label>
                      <input
                        type="date"
                        value={c.capturedAt ?? ""}
                        onChange={(e) => up(c.id, { capturedAt: e.target.value || undefined })}
                      />
                    </div>
                    <div className="field cred-detail-notes">
                      <label>{t("intel.creds.notes")}</label>
                      <input
                        value={String(c.notes ?? "")}
                        onChange={(e) => up(c.id, { notes: e.target.value })}
                      />
                    </div>
                    {c.type === "hash" && (
                      <button className="cred-crack-btn" onClick={() => addCracked(c)}>
                        <Plus size={13} /> {t("intel.creds.addCracked")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
            </Fragment>
          ))}
        </tbody>
      </table>

      {harvested.length > 0 && (
        <>
          <div className="section-label">{t("intel.creds.fromCanvas")}</div>
          {harvested.map((h) => (
            <div key={h.id} className="harvest-row">
              <span className="mono" style={{ flex: 1 }}>
                {h.domain ? `${h.domain}\\` : ""}
                {h.username || t("intel.creds.noUser")} : {h.secret} <span className="tag">{h.source}</span>
              </span>
              <button className="icon-btn" onClick={() => setCreds([{ ...h, id: newId("c") }, ...creds])}>
                <Download size={13} /> {t("intel.creds.addToVault")}
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function CvssEditor({ value, onChange }: { value?: string; onChange: (cvss: string | undefined) => void }) {
  const { t } = useTranslation()
  const metrics = value ? parseVector(value) : DEFAULT_CVSS
  const score = value ? baseScore(metrics) : null
  return (
    <details className="cvss">
      <summary>
        <span>CVSS: {score != null ? `${score?.toFixed(1)} (${cvssRating(score)})` : t("intel.findings.cvssNotSet")}</span>
        {value && (
          <button type="button" className="cvss-clear" onClick={(e) => { e.preventDefault(); onChange(undefined) }}>
            {t("common.clear")}
          </button>
        )}
      </summary>
      <div className="cvss-grid">
        {CVSS_METRICS.map((m) => (
          <div key={m.key} className="field">
            <label>{m.label}</label>
            <select
              value={metrics[m.key]}
              onChange={(e) => onChange(buildVector({ ...metrics, [m.key]: e.target.value } as CvssMetrics))}
            >
              {m.options.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </details>
  )
}

function FindingsTable() {
  const { t } = useTranslation()
  const { findings, setFindings } = useIntel()
  const { nodes } = useCanvas()
  const { current, settings, nameIndex } = useApp()
  const imgUrl = (name: string) => {
    if (!current || !settings) return ""
    const p = resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), name)
    return p ? convertFileSrc(p) : ""
  }
  const addShot = async (f: Finding, file: File) => {
    if (!current) return
    const dataUrl: string = await new Promise((res) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.readAsDataURL(file)
    })
    const name = await api.saveImage(current.meta.name, dataUrl)
    const item: EvidenceItem = { id: newId("e"), image: name, caption: "" }
    up(f.id, { evidence: [...(f.evidence ?? []), item] })
  }
  const hostNodes = nodes
    .filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type) && (n.data.ip || n.data.hostname))
    .map((n) => ({ id: n.id, label: n.data.hostname || n.data.ip || n.data.label }))
  const up = (id: string, patch: Partial<Finding>) =>
    setFindings(findings.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  const sorted = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))

  const [library, setLibrary] = useState<FindingTemplate[]>([])
  useEffect(() => {
    void api.loadFindingLibrary().then((lib) => setLibrary(lib.templates))
  }, [])
  const insertTemplate = (tpl: FindingTemplate) => {
    setFindings([
      {
        id: newId("f"),
        title: tpl.title,
        severity: (tpl.severity || "medium") as Severity,
        status: "open",
        description: tpl.description,
        remediation: tpl.remediation || undefined,
        cwe: tpl.cwe || undefined,
        cve: tpl.cve || undefined,
        references: tpl.references.length ? tpl.references : undefined,
        cvss: tpl.cvss || undefined,
      },
      ...findings,
    ])
  }

  return (
    <div className="panel" style={{ flex: 1 }}>
      <div className="surface-head">
        <strong>{t("intel.findings.title")}</strong>
        <span className="spacer" />
        {library.length > 0 && (
          <select
            className="lib-pick"
            value=""
            onChange={(e) => {
              const tpl = library.find((x) => x.id === e.target.value)
              if (tpl) insertTemplate(tpl)
            }}
          >
            <option value="">{t("intel.findings.fromLibrary")}</option>
            {library.map((x) => (
              <option key={x.id} value={x.id}>{x.title}</option>
            ))}
          </select>
        )}
        <button
          className="primary"
          onClick={() =>
            setFindings([
              { id: newId("f"), title: "", severity: "medium", status: "open", description: "" },
              ...findings,
            ])
          }
        >
          <Plus size={13} /> {t("intel.findings.add")}
        </button>
      </div>
      {findings.length === 0 && <div className="hint">{t("intel.findings.empty")}</div>}
      {sorted.map((f) => (
        <div key={f.id} className="rule-card">
          <div className="rule-head">
            <span className="ring" style={{ background: SEVERITY_COLOR[f.severity] }} />
            <input
              className="finding-title"
              placeholder={t("intel.findings.titlePlaceholder")}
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
            <button className="icon-btn" onClick={() => setFindings(findings.filter((x) => x.id !== f.id))}>
              <Trash2 size={13} />
            </button>
          </div>
          <div className="rule-body">
            <textarea
              rows={3}
              placeholder={t("intel.findings.descPlaceholder")}
              value={f.description}
              onChange={(e) => up(f.id, { description: e.target.value })}
            />
            <div className="field">
              <label>{t("intel.findings.assets")}</label>
              <div className="asset-chips">
                {(f.assets ?? []).map((id) => {
                  const node = nodes.find((n) => n.id === id)
                  const label = node ? node.data.hostname || node.data.ip || node.data.label : id
                  return (
                    <span key={id} className="chip on" onClick={() => up(f.id, { assets: (f.assets ?? []).filter((x) => x !== id) })}>
                      {label} <X size={11} />
                    </span>
                  )
                })}
                <select
                  value=""
                  onChange={(e) => e.target.value && up(f.id, { assets: [...(f.assets ?? []), e.target.value] })}
                >
                  <option value="">{t("intel.findings.addAsset")}</option>
                  {hostNodes
                    .filter((h) => !(f.assets ?? []).includes(h.id))
                    .map((h) => (
                      <option key={h.id} value={h.id}>{h.label}</option>
                    ))}
                </select>
              </div>
            </div>
            <div className="input-grid">
              <label>{t("intel.findings.cwe")}</label>
              <input value={f.cwe ?? ""} placeholder="CWE-89" onChange={(e) => up(f.id, { cwe: e.target.value })} />
              <label>{t("intel.findings.cve")}</label>
              <input value={f.cve ?? ""} placeholder="CVE-2021-1234" onChange={(e) => up(f.id, { cve: e.target.value })} />
            </div>
            <div className="field">
              <label>{t("intel.findings.remediation")}</label>
              <textarea
                rows={2}
                placeholder={t("intel.findings.remediationPlaceholder")}
                value={f.remediation ?? ""}
                onChange={(e) => up(f.id, { remediation: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("intel.findings.references")}</label>
              <textarea
                rows={2}
                placeholder={t("intel.findings.referencesPlaceholder")}
                value={(f.references ?? []).join("\n")}
                onChange={(e) => up(f.id, { references: e.target.value.split("\n") })}
              />
            </div>
            <div className="field">
              <label>{t("intel.findings.evidence")}</label>
              <div className="evidence-grid">
                {(f.evidence ?? []).map((ev) => (
                  <figure key={ev.id} className="evidence-item">
                    <img src={imgUrl(ev.image)} alt={ev.caption || ev.image} />
                    <input
                      placeholder={t("intel.findings.captionPlaceholder")}
                      value={ev.caption ?? ""}
                      onChange={(e) =>
                        up(f.id, {
                          evidence: (f.evidence ?? []).map((x) => (x.id === ev.id ? { ...x, caption: e.target.value } : x)),
                        }) 
                      }
                    />
                    <button
                      className="icon-btn evidence-del"
                      onClick={() => up(f.id, { evidence: (f.evidence ?? []).filter((x) => x.id !== ev.id) })}
                    >
                      <X size={12} />
                    </button>
                  </figure>
                ))}
                <label className="evidence-add">
                  <Plus size={16} />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void addShot(f, file)
                      e.target.value = ""
                    }}
                  />
                </label>
              </div>
            </div>
            <CvssEditor value={f.cvss} onChange={(cvss) => up(f.id, { cvss })} />
          </div>
        </div>
      ))}
    </div>
  )
}

function ActivityLog() {
  const { t } = useTranslation()
  const { entries, add, remove } = useActivity()
  const [text, setText] = useState("")
  const [kind, setKind] = useState("note")
  const submit = () => {
    add(text, kind)
    setText("")
  }
  return (
    <div className="panel" style={{ flex: 1 }}>
      <strong>{t("intel.activity.title")}</strong>
      <div className="activity-compose">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {ACTIVITY_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          className="activity-input"
          placeholder={t("intel.activity.placeholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button className="primary" onClick={submit}>
          {t("common.add")}
        </button>
      </div>
      {entries.length === 0 && <div className="hint">{t("intel.activity.empty")}</div>}
      {entries.map((e) => (
        <div key={e.ts} className="activity-row">
          <span className="mono hint activity-time">{e.ts.replace("T", " ").slice(5, 19)}</span>
          <span className="tag">{e.kind}</span>
          <span style={{ flex: 1 }}>{e.text}</span>
          <button className="icon-btn" onClick={() => remove(e.ts)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default function IntelView() {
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
      {tab === "creds" ? <CredVault /> : tab === "findings" ? <FindingsTable /> : <ActivityLog />}
    </div>
  )
}
