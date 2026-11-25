import { Fragment, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { useIntel } from "../../store/intel"
import { useCanvas } from "../../store/canvas"
import { isMachineNode } from "../canvas/nodeData"
import { useActivity } from "../../store/activity"
import { Credential, SECRET_TYPES, HASH_FORMATS, newId } from "./types"
import { Plus, Trash2, Download, ChevronDown, Eye, EyeOff, KeyRound } from "lucide-react"
import { EmptyState } from "../../lib/EmptyState"
import { CredImport } from "./CredImport"

const CRED_COLS = ["user", "secret", "type", "domain", "source", "worksOn"]

export function CredVault() {
  const { t } = useTranslation()
  const { creds, setCreds } = useIntel()
  const { nodes } = useCanvas()
  const addActivity = useActivity((s) => s.add)
  const machines = nodes.filter(isMachineNode)
  const hosts = machines.flatMap((n) =>
    n.data.ip ? [{ ip: n.data.ip, label: n.data.label, hostname: n.data.hostname }] : []
  )
  const [open, setOpen] = useState<string | null>(null)
  const [reveal, setReveal] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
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
    addActivity(t("intel.activity.auto.cracked", { user: hash.username || t("intel.creds.noUser") }), "cred")
  }

  const harvested = useMemo(() => {
    const out: Credential[] = []
    for (const n of machines) {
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

  const addCred = () =>
    setCreds([
      { id: newId("c"), username: "", secret: "", type: "password", domain: "", source: "", worksOn: [], notes: "" },
      ...creds,
    ])

  const toggleHost = (c: Credential, ip: string) => {
    const worksOn = c.worksOn.includes(ip) ? c.worksOn.filter((h) => h !== ip) : [...c.worksOn, ip]
    up(c.id, { worksOn })
  }

  return (
    <div className="panel u-flex-1">
      <div className="surface-head">
        <strong>{t("intel.creds.title")}</strong>
        <span className="spacer" />
        <button
          className="icon-btn"
          title={reveal ? t("intel.creds.hide") : t("intel.creds.reveal")}
          aria-pressed={reveal}
          onClick={() => setReveal((v) => !v)}
        >
          {reveal ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
        <button onClick={() => setImportOpen((v) => !v)}>
          <Download size={13} /> {t("intel.creds.import")}
        </button>
        <button className="primary" onClick={addCred}>
          <Plus size={13} /> {t("intel.creds.add")}
        </button>
      </div>

      {importOpen && <CredImport onClose={() => setImportOpen(false)} />}

      {creds.length === 0 && (
        <EmptyState
          icon={KeyRound}
          title={t("intel.creds.empty")}
          body={t("intel.creds.emptyBody")}
          action={
            <button className="primary" onClick={addCred}>
              <Plus size={13} /> {t("intel.creds.add")}
            </button>
          }
        />
      )}

      {creds.length > 0 && (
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
                <input
                  className="mono cred-secret"
                  type={reveal ? "text" : "password"}
                  value={c.secret}
                  onChange={(e) => up(c.id, { secret: e.target.value })} />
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
                      {h.hostname ? `${h.ip} · ${h.hostname}` : h.ip}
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
                        value={c.notes}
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
      )}

      {harvested.length > 0 && (
        <>
          <div className="section-label">{t("intel.creds.fromCanvas")}</div>
          {harvested.map((h) => (
            <div key={h.id} className="harvest-row">
              <span className="mono u-flex-1">
                {h.domain ? `${h.domain}\\` : ""}
                {h.username || t("intel.creds.noUser")} : {reveal ? h.secret : "••••••••"} <span className="tag">{h.source}</span>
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
