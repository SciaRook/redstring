import { useState } from "react";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { useDialog } from "../../lib/useDialog";

const KINDS = ["lab", "exam", "network", "htb"]

export default function NewCaseDialog({ onClose }: { onClose: () => void }) {
  const { refreshCases, openCase } = useApp()
  const [name, setName] = useState("")
  const [kind, setKind] = useState("lab")
  const [description, setDescription] = useState("")
  const [targets, setTargets] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const dialogRef = useDialog<HTMLDivElement>(onClose)

  const submit = async() => {
    if (!name.trim()) {
      setError("Name is required")
      return
    }
    setBusy(true)
    try {
      const list = targets
        .split(/[\n,]/)
        .map((t) => t.trim())
        .filter(Boolean)
      await api.createCase(name.trim(), kind, description, list)
      await refreshCases()
      await openCase(name.trim())
      onClose()
    } catch (e) {
      setError(String(e))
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
        <strong id="newcase-title">New case</strong>
        <div className="field">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Test-Ch19" />
        </div>
        <div className="row">
          <div className="field">
            <label>Type</label>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label>Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <label>Targets (one per line or comma separated)</label>
          <textarea
            rows={4}
            className="mono"
            value={targets}
            onChange={(e) => setTargets(e.target.value)}
            placeholder={"CONFLUENCE01\nPGDATABASE01\nHRSHARES"}
          />
        </div>
        {error && <div className="pill warn">{error}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button style={{ flex: "none" }} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" style={{ flex: "none" }} disabled={busy} onClick={submit}>
            Create
          </button>
        </div>
      </div>
    </div>
  )
}
