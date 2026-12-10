import { Fragment, useState } from "react"
import { useTranslation } from "react-i18next"
import { addCredential, removeCredential, setWorksOn, updateCredential } from "../../store/intel"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { CREDENTIALS } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import { useCanvas } from "../../store/canvas"
import { hostDisplayName, isMachineNode } from "../canvas/nodeData"
import { machineTypeDef } from "../canvas/nodeTypes"
import { logActivity } from "../../store/activity"
import { Credential, SECRET_TYPES, HASH_FORMATS, accountLabel, newCredential } from "./types"
import { Plus, Trash2, Download, ChevronDown, Eye, EyeOff, KeyRound, Copy, Check, X } from "lucide-react"
import { EmptyState } from "../../lib/EmptyState"
import { Select } from "../../lib/Select"
import { CredImport } from "./CredImport"

const CRED_COLS = ["user", "secret", "type", "domain", "source", "worksOn"]
// How long the copy button shows its confirmation tick
const COPIED_MS = 1200

export function CredVault() {
  const { t } = useTranslation()
  const credentials = useCaseDoc(CREDENTIALS)
  const { nodes } = useCanvas()
  const credentialNodes = nodes.filter(isMachineNode).filter((n) => machineTypeDef(n.data.type).sections.includes("credentials"))
  const [open, setOpen] = useState<string | null>(null)
  const [reveal, setReveal] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  const copyField = (key: string, value: string) => {
    if (!value) return
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(key)
      window.setTimeout(() => setCopied((cur) => (cur === key ? null : cur)), COPIED_MS)
    })
  }
  if (credentials.status !== "success") return <LoadState error={credentials.error} />
  const creds = credentials.data
  const hashCreds = creds.filter((c) => c.type === "hash")

  const addCracked = (hash: Credential) => {
    const cracked = newCredential({
      username: hash.username,
      domain: hash.domain,
      source: hash.source,
      worksOn: hash.worksOn,
      crackedFrom: hash.id,
      capturedVia: "cracked",
    })
    addCredential(cracked)
    setOpen(cracked.id)
    logActivity(t("intel.activity.auto.cracked", { user: hash.username || t("intel.creds.noUser") }), "cred")
  }

  const addCred = () => addCredential(newCredential())

  return (
    <div className="panel u-flex-1">
      <div className="surface-head sticky">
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
                <div className="cred-copy-field">
                  <input className="mono" value={c.username} onChange={(e) => updateCredential(c.id, { username: e.target.value })} />
                  <button
                    className="icon-btn cred-copy"
                    title={t("intel.creds.copyUser")}
                    disabled={!c.username}
                    onClick={() => copyField(`${c.id}:user`, c.username)}
                  >
                    {copied === `${c.id}:user` ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                </div>
              </td>
              <td>
                <div className="cred-copy-field">
                  <input
                    className="mono cred-secret"
                    type={reveal ? "text" : "password"}
                    value={c.secret}
                    onChange={(e) => updateCredential(c.id, { secret: e.target.value })} />
                  <button
                    className="icon-btn cred-copy"
                    title={t("intel.creds.copySecret")}
                    disabled={!c.secret}
                    onClick={() => copyField(`${c.id}:secret`, c.secret)}
                  >
                    {copied === `${c.id}:secret` ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                </div>
              </td>
              <td>
                <Select value={c.type} options={SECRET_TYPES} onChange={(type) => updateCredential(c.id, { type })} />
                {c.crackedFrom && <span className="tag cracked-tag" title={t("intel.creds.crackedFromTip")}>{t("intel.creds.crackedTag")}</span>}
              </td>
              <td>
                <input className="mono" value={c.domain} onChange={(e) => updateCredential(c.id, { domain: e.target.value })} />
              </td>
              <td>
                <input value={c.source} onChange={(e) => updateCredential(c.id, { source: e.target.value })} />
              </td>
              <td>
                <div className="cred-hosts">
                  {c.worksOn.map((nodeId) => {
                    const node = nodes.find((n) => n.id === nodeId)
                    if (!node || !isMachineNode(node)) return null
                    const label = hostDisplayName(node.data)
                    return (
                      <span key={nodeId} className="chip on" title={label} onClick={() => setWorksOn(c.id, nodeId, false)}>
                        <span className="cred-host-name">{label}</span>
                        <X size={11} />
                      </span>
                    )
                  })}
                  <select
                    className="cred-add-host"
                    value=""
                    onChange={(e) => e.target.value && setWorksOn(c.id, e.target.value, true)}
                  >
                    <option value="">{t("intel.creds.addHost")}</option>
                    {credentialNodes
                      .filter((n) => !c.worksOn.includes(n.id))
                      .map((n) => (
                        <option key={n.id} value={n.id}>{hostDisplayName(n.data)}</option>
                      ))}
                  </select>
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
                <button className="icon-btn cred-del" onClick={() => removeCredential(c.id)}>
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
                          onChange={(e) => updateCredential(c.id, { hashFormat: (e.target.value || undefined) as Credential["hashFormat"] })}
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
                          onChange={(e) => updateCredential(c.id, { crackedFrom: e.target.value || undefined })}
                        >
                          <option value="">{t("intel.creds.crackedFromNone")}</option>
                          {hashCreds
                            .filter((h) => h.id !== c.id)
                            .map((h) => (
                              <option key={h.id} value={h.id}>{accountLabel(h, t("intel.creds.noUser"))}</option>
                            ))}
                        </select>
                      </div>
                    )}
                    <div className="field">
                      <label>{t("intel.creds.capturedVia")}</label>
                      <input
                        value={c.capturedVia ?? ""}
                        placeholder={t("intel.creds.capturedViaPlaceholder")}
                        onChange={(e) => updateCredential(c.id, { capturedVia: e.target.value || undefined })}
                      />
                    </div>
                    <div className="field">
                      <label>{t("intel.creds.capturedAt")}</label>
                      <input
                        type="date"
                        value={c.capturedAt ?? ""}
                        onChange={(e) => updateCredential(c.id, { capturedAt: e.target.value || undefined })}
                      />
                    </div>
                    <div className="field cred-detail-notes">
                      <label>{t("intel.creds.notes")}</label>
                      <input
                        value={c.notes}
                        onChange={(e) => updateCredential(c.id, { notes: e.target.value })}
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
    </div>
  )
}
