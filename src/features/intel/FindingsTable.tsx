import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { api, FindingTemplate } from "../../lib/api"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { FINDINGS } from "../../lib/caseData/docs"
import { LoadState } from "../../lib/LoadState"
import { errorMessage, unwrap } from "../../lib/errors"
import type { ToastFn } from "../shell/Toast"
import { fileToDataUrl } from "../../lib/file"
import { addFinding, addFindingEvidence, removeFinding, updateFinding } from "../../store/intel"
import { useCanvas } from "../../store/canvas"
import { hostDisplayName, isAddressedHost, isMachineNode } from "../canvas/nodeData"
import {
  Finding,
  EvidenceItem,
  SEVERITIES,
  sortBySeverity,
  coerceSeverity,
  FINDING_STATUSES,
  SEVERITY_COLOR,
  newId,
} from "./types"
import { CVSS_METRICS, DEFAULT_CVSS, CvssMetrics, baseScore, buildVector, cvssRating, parseVector } from "../../lib/cvss"
import { FindingLibraryPicker } from "./FindingLibraryPicker"
import { useApp, resolveImage, storageBase } from "../../store/app"
import { convertFileSrc } from "@tauri-apps/api/core"
import { Plus, Trash2, X, FileWarning } from "lucide-react"
import { EmptyState } from "../../lib/EmptyState"
import { Select } from "../../lib/Select"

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

export function FindingsTable({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const query = useCaseDoc(FINDINGS)
  const library = useQuery({ queryKey: ["finding-library"], queryFn: () => api.loadFindingLibrary().then(unwrap) }).data?.templates ?? []
  const { nodes } = useCanvas()
  const { current, settings, nameIndex } = useApp()
  const imgUrl = (name: string) => {
    if (!current || !settings) return ""
    const p = resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), settings.vaultRoot, name)
    return p ? convertFileSrc(p) : ""
  }
  const addShot = async (f: Finding, file: File) => {
    if (!current) return
    const dataUrl = await fileToDataUrl(file)
    const saved = await api.saveImage(current.meta.name, dataUrl)
    if (saved.status === "error") {
      onToast(errorMessage(saved.error), "error")
      return
    }
    const item: EvidenceItem = { id: newId("e"), image: saved.data, caption: "" }
    addFindingEvidence(f.id, item)
  }
  const hostNodes = nodes
    .filter(isAddressedHost)
    .map((n) => ({ id: n.id, label: hostDisplayName(n.data) }))
  if (query.status !== "success") return <LoadState error={query.error} />
  const findings = query.data
  const addBlank = () => addFinding({ id: newId("f"), title: "", severity: "medium", status: "open", description: "" })
  const sorted = sortBySeverity(findings)

  const insertTemplate = (tpl: FindingTemplate) => {
    addFinding(
      {
        id: newId("f"),
        title: tpl.title,
        severity: coerceSeverity(tpl.severity),
        status: "open",
        description: tpl.description,
        remediation: tpl.remediation || undefined,
        cwe: tpl.cwe || undefined,
        cve: tpl.cve || undefined,
        references: tpl.references.length ? tpl.references : undefined,
        cvss: tpl.cvss || undefined,
      },
    )
  }

  return (
    <div className="panel u-flex-1">
      <div className="surface-head sticky">
        <strong>{t("intel.findings.title")}</strong>
        <span className="spacer" />
        <FindingLibraryPicker library={library} onPick={insertTemplate} />
        <button className="primary" onClick={addBlank}>
          <Plus size={13} /> {t("intel.findings.add")}
        </button>
      </div>
      {findings.length === 0 && (
        <EmptyState
          icon={FileWarning}
          title={t("intel.findings.empty")}
          body={t("intel.findings.emptyBody")}
          action={
            <button className="primary" onClick={addBlank}>
              <Plus size={13} /> {t("intel.findings.add")}
            </button>
          }
        />
      )}
      {sorted.map((f) => (
        <div key={f.id} className="rule-card">
          <div className="rule-head">
            <span className="ring" style={{ background: SEVERITY_COLOR[f.severity] }} />
            <input
              className="finding-title"
              placeholder={t("intel.findings.titlePlaceholder")}
              value={f.title}
              onChange={(e) => updateFinding(f.id, { title: e.target.value })}
            />
            <Select value={f.severity} options={SEVERITIES} onChange={(severity) => updateFinding(f.id, { severity })} />
            <Select value={f.status} options={FINDING_STATUSES} onChange={(status) => updateFinding(f.id, { status })} />
            <button className="icon-btn" onClick={() => removeFinding(f.id)}>
              <Trash2 size={13} />
            </button>
          </div>
          <div className="rule-body">
            <textarea
              rows={3}
              placeholder={t("intel.findings.descPlaceholder")}
              value={f.description}
              onChange={(e) => updateFinding(f.id, { description: e.target.value })}
              onPaste={(e) => {
                const items = Array.from(e.clipboardData.items).filter((i) => i.type.startsWith("image/"))
                if (items.length === 0) return
                e.preventDefault()
                for (const it of items) {
                  const file = it.getAsFile()
                  if (file) void addShot(f, file)
                }
              }}
            />
            <div className="field">
              <label>{t("intel.findings.impact")}</label>
              <textarea
                rows={2}
                placeholder={t("intel.findings.impactPlaceholder")}
                value={f.impact ?? ""}
                onChange={(e) => updateFinding(f.id, { impact: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("intel.findings.assets")}</label>
              <div className="asset-chips">
                {(f.assets ?? []).map((id) => {
                  const node = nodes.find((n) => n.id === id)
                  const label = node && isMachineNode(node) ? hostDisplayName(node.data) : id
                  return (
                    <span key={id} className="chip on" onClick={() => updateFinding(f.id, { assets: (f.assets ?? []).filter((x) => x !== id) })}>
                      {label} <X size={11} />
                    </span>
                  )
                })}
                <select
                  value=""
                  onChange={(e) => e.target.value && updateFinding(f.id, { assets: [...(f.assets ?? []), e.target.value] })}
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
              <input value={f.cwe ?? ""} placeholder="CWE-89" onChange={(e) => updateFinding(f.id, { cwe: e.target.value })} />
              <label>{t("intel.findings.cve")}</label>
              <input value={f.cve ?? ""} placeholder="CVE-2021-1234" onChange={(e) => updateFinding(f.id, { cve: e.target.value })} />
            </div>
            <div className="field">
              <label>{t("intel.findings.remediation")}</label>
              <textarea
                rows={2}
                placeholder={t("intel.findings.remediationPlaceholder")}
                value={f.remediation ?? ""}
                onChange={(e) => updateFinding(f.id, { remediation: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("intel.findings.references")}</label>
              <textarea
                rows={2}
                placeholder={t("intel.findings.referencesPlaceholder")}
                value={(f.references ?? []).join("\n")}
                onChange={(e) => updateFinding(f.id, { references: e.target.value.split("\n") })}
              />
            </div>
            <div className="field">
              <label>{t("intel.findings.evidence")}</label>
              <div className="hint">{t("intel.findings.evidenceHint")}</div>
              <div
                className="evidence-grid"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  for (const file of Array.from(e.dataTransfer.files)) {
                    if (file.type.startsWith("image/")) void addShot(f, file)
                  }
                }}
              >
                {(f.evidence ?? []).map((ev) => (
                  <figure key={ev.id} className="evidence-item">
                    <img src={imgUrl(ev.image)} alt={ev.caption || ev.image} />
                    <input
                      placeholder={t("intel.findings.captionPlaceholder")}
                      value={ev.caption ?? ""}
                      onChange={(e) =>
                        updateFinding(f.id, {
                          evidence: (f.evidence ?? []).map((x) => (x.id === ev.id ? { ...x, caption: e.target.value } : x)),
                        })
                      }
                    />
                    <button
                      className="icon-btn evidence-del"
                      onClick={() => updateFinding(f.id, { evidence: (f.evidence ?? []).filter((x) => x.id !== ev.id) })}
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
            <CvssEditor value={f.cvss} onChange={(cvss) => updateFinding(f.id, { cvss })} />
          </div>
        </div>
      ))}
    </div>
  )
}
