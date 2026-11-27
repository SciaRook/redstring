import { errorMessage, unwrap } from "../../lib/errors"
import { useState } from "react";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { useDialog } from "../../lib/useDialog";
import { METHODOLOGIES, getMethodology } from "../../lib/methodologies";
import { useTranslation } from "react-i18next";

export default function NewCaseDialog({ onClose }: { onClose: () => void }) {
  const { refreshCases, openCase } = useApp()
  const [name, setName] = useState("")
  const [kind, setKind] = useState("oscp")
  const [description, setDescription] = useState("")
  const [targets, setTargets] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const dialogRef = useDialog<HTMLDivElement>(onClose)
  const { t } = useTranslation()

  const submit = async() => {
    if (!name.trim()) {
      setError(t("cases.new.nameRequired"))
      return
    }
    setBusy(true)
    try {
      const list = targets
        .split(/[\n,]/)
        .map((t) => t.trim())
        .filter(Boolean)
      unwrap(await api.createCase(name.trim(), kind, description, list))
      await refreshCases()
      await openCase(name.trim())
      onClose()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="newcase-title"
        onClick={(e) => e.stopPropagation()}
      >
        <strong id="newcase-title">{t("cases.new.title")}</strong>
        <div className="field">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="acme-internal" />
        </div>
        <div className="row">
          <div className="field">
            <label>{t("cases.new.type")}</label>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {METHODOLOGIES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <div className="hint">{getMethodology(kind).description}</div>
          </div>
        </div>
        <div className="field">
          <label>{t("cases.new.description")}</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <label>{t("cases.new.targets")}</label>
          <textarea
            rows={4}
            className="mono"
            value={targets}
            onChange={(e) => setTargets(e.target.value)}
            placeholder={"web01\n10.0.0.0/24\nhttps://app.test"}
          />
        </div>
        {error && <div className="pill warn">{error}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="u-flex-none" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button className="primary u-flex-none" disabled={busy} onClick={submit}>
            {t("common.create")}
          </button>
        </div>
      </div>
    </div>
  )
}
