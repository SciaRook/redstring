import { errorMessage } from "../../lib/errors"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { api, Snapshot } from "../../lib/api"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useIntel } from "../../store/intel"
import { useActivity } from "../../store/activity"
import { useDialog } from "../../lib/useDialog"

export function RestoreDialog({ caseName, onClose }: { caseName: string; onClose: () => void }) {
  const { t } = useTranslation()
  const [snaps, setSnaps] = useState<Snapshot[]>([])
  const [selected, setSelected] = useState("")
  const [newName, setNewName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const dialogRef = useDialog<HTMLDivElement>(onClose)

  useEffect(() => {
    void api.listSnapshots(caseName).then(setSnaps).catch(() => setSnaps([]))
  }, [caseName])

  const restore = async (toNew: boolean) => {
    if (!selected || (toNew && !newName.trim())) return
    setBusy(true)
    setError("")
    try {
      const result = await api.restoreSnapshot(caseName, selected, toNew ? newName.trim() : null)
      const app = useApp.getState()
      await app.refreshCases()
      await app.openCase(result)
      // Reload the per-view stores from the restored files (same-name restore won't retrigger the effect).
      await useCanvas.getState().load(result)
      await useIntel.getState().load(result)
      await useActivity.getState().load(result)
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
        aria-labelledby="restore-title"
        onClick={(e) => e.stopPropagation()}
      >
        <strong id="restore-title">{t("snapshots.restoreTitle")}</strong>
        {snaps.length === 0 ? (
          <div className="hint">{t("snapshots.none")}</div>
        ) : (
          <div className="snap-list">
            {snaps.map((s) => (
              <label key={s.name} className={`snap-row ${selected === s.name ? "on" : ""}`}>
                <input
                  type="radio"
                  name="snap"
                  checked={selected === s.name}
                  onChange={() => setSelected(s.name)}
                />
                <span>{new Date(s.modified * 1000).toLocaleString()}</span>
                <span className="spacer" />
                <span className="hint">{Math.max(1, Math.round(s.size / 1024))} KB</span>
              </label>
            ))}
          </div>
        )}
        <div className="hint">{t("snapshots.restoreHint")}</div>
        <div className="field">
          <label>{t("snapshots.newCaseName")}</label>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("snapshots.newCasePlaceholder")} />
        </div>
        {error && <div className="pill warn">{error}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button style={{ flex: "none" }} onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button style={{ flex: "none" }} disabled={busy || !selected} onClick={() => restore(false)}>
            {t("snapshots.restoreHere")}
          </button>
          <button className="primary" style={{ flex: "none" }} disabled={busy || !selected || !newName.trim()} onClick={() => restore(true)}>
            {t("snapshots.restoreNew")}
          </button>
        </div>
      </div>
    </div>
  )
}
