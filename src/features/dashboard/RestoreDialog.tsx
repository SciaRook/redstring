import { errorMessage, unwrap } from "../../lib/errors"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { api } from "../../lib/api"
import { caseKey } from "../../lib/caseData/client"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { useDialog } from "../../lib/useDialog"
import { snapshotsQuery } from "./snapshots"

export function RestoreDialog({ caseName, onClose }: { caseName: string; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const snapshots = useQuery(snapshotsQuery(caseName))
  const snaps = snapshots.data ?? []
  const [selected, setSelected] = useState("")
  const [newName, setNewName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const dialogRef = useDialog<HTMLDivElement>(onClose)

  const restore = async (toNew: boolean) => {
    if (!selected || (toNew && !newName.trim())) return
    setBusy(true)
    setError("")
    try {
      const restored = unwrap(await api.restoreSnapshot(caseName, selected, toNew ? newName.trim() : null))
      const app = useApp.getState()
      await app.refreshCases()
      await app.openCase(restored)
      await queryClient.invalidateQueries({ queryKey: caseKey(restored) })
      await queryClient.invalidateQueries({ queryKey: ["note"] })
      const canvasError = await useCanvas.getState().load(restored)
      if (canvasError) throw new Error(canvasError)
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
        {snapshots.isError ? (
          <div className="pill warn">{snapshots.error.message}</div>
        ) : snaps.length === 0 ? (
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
          <button className="u-flex-none" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button className="u-flex-none" disabled={busy || !selected} onClick={() => restore(false)}>
            {t("snapshots.restoreHere")}
          </button>
          <button className="primary u-flex-none" disabled={busy || !selected || !newName.trim()} onClick={() => restore(true)}>
            {t("snapshots.restoreNew")}
          </button>
        </div>
      </div>
    </div>
  )
}
