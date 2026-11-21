import { errorMessage } from "../../lib/errors"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ask } from "@tauri-apps/plugin-dialog"
import { api } from "../../lib/api"
import { useApp } from "../../store/app"
import { keyActivate } from "../../lib/keyActivate"
import { ToastFn } from "./Toast"
import { Plus, FileText, FilePlus2, Trash2, Pencil, Check } from "lucide-react"

interface ExplorerProps {
  showSettings: boolean
  onShowSettings: (v: boolean) => void
  onNewCase: () => void
  onToast: ToastFn
}

export default function Explorer({ showSettings, onShowSettings, onNewCase, onToast }: ExplorerProps) {
  const app = useApp()
  const { t } = useTranslation()
  const [newNote, setNewNote] = useState("")
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState("")

  const addNote = async () => {
    if (!app.current || !newNote.trim()) return
    try {
      const path = await api.addNote(app.current.meta.name, newNote.trim(), true)
      await app.reloadNotes()
      app.openTab({ id: path, kind: "note", title: newNote.trim(), path })
      setNewNote("")
    } catch (e) {
      onToast(errorMessage(e), "error")
    }
  }

  const deleteNote = async (path: string, name: string) => {
    const ok = await ask(t("shell.deleteNoteConfirm", { name }), { title: t("shell.deleteNote"), kind: "warning" })
    if (!ok) return
    try {
      await api.deleteNote(path)
      app.closeTab(path)
      await app.reloadNotes()
    } catch (e) {
      onToast(errorMessage(e), "error")
    }
  }

  const commitRename = async (path: string) => {
    const title = renameVal.trim()
    setRenaming(null)
    if (!title) return
    try {
      const newPath = await api.renameNote(path, title)
      if (app.tabs.some((tb) => tb.id === path)) {
        app.closeTab(path)
        app.openTab({ id: newPath, kind: "note", title, path: newPath })
      }
      await app.reloadNotes()
    } catch (e) {
      onToast(errorMessage(e), "error")
    }
  }

  const deleteCase = async (name: string) => {
    const ok = await ask(`Delete case "${name}"? This permanently removes its notes, canvas, credentials and findings from disk.`, {
      title: "Delete case",
      kind: "warning",
    })
    if (!ok) return
    try {
      await app.deleteCase(name)
      onToast(`Deleted ${name}`)
    } catch (e) {
      onToast(errorMessage(e), "error")
    }
  }

  return (
    <nav className="explorer" aria-label={t("shell.explorer")}>
      <div className="explorer-section">
        {t("shell.cases")}
        <button className="ghost-btn" aria-label={t("cases.new.title")} onClick={onNewCase}>
          <Plus size={14} />
        </button>
      </div>
      <div className="case-list" style={{ flex: 1 }}>
        {app.cases.map((c) => {
          const active = app.current?.meta.name === c.name && !showSettings
          const openThis = () => {
            onShowSettings(false)
            void app.openCase(c.name)
          }
          return (
            <div
              key={c.name}
              className={`case-item ${active ? "active" : ""}`}
              style={{ flexDirection: "row", alignItems: "center", gap: "var(--sp-2)" }}
              role="button"
              tabIndex={0}
              aria-current={active ? "page" : undefined}
              onClick={openThis}
              onKeyDown={keyActivate(openThis)}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "0.143rem", flex: 1, minWidth: 0 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                <span className="kind">{c.kind}</span>
              </div>
              <button
                className="ghost-btn"
                title={t("shell.deleteCase")}
                aria-label={t("shell.deleteCaseNamed", { name: c.name })}
                style={{ flex: "none" }}
                onClick={(e) => {
                  e.stopPropagation()
                  void deleteCase(c.name)
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          )
        })}
        {app.cases.length === 0 && (
          <div className="hint" style={{ padding: "var(--sp-2)" }}>{t("shell.noCases")}</div>
        )}
      </div>

      {app.current && !showSettings && (
        <>
          <div className="explorer-section">{t("shell.notes")}</div>
          <div className="case-list" style={{ flex: "0 1 auto", maxHeight: "15.714rem" }}>
            {app.current.notes.map((n) => {
              const active = app.activeTab === n.path
              const openThis = () => app.openTab({ id: n.path, kind: "note", title: n.name, path: n.path })
              if (renaming === n.path) {
                return (
                  <div key={n.path} className="case-item" style={{ flexDirection: "row", alignItems: "center", gap: "var(--sp-2)" }}>
                    <FileText size={13} />
                    <input
                      autoFocus
                      style={{ flex: 1, minWidth: 0 }}
                      value={renameVal}
                      onChange={(e) => setRenameVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void commitRename(n.path)
                        if (e.key === "Escape") setRenaming(null)
                      }}
                      onBlur={() => void commitRename(n.path)}
                    />
                    <button className="ghost-btn" style={{ flex: "none" }} aria-label={t("shell.renameNote")} onMouseDown={(e) => e.preventDefault()}>
                      <Check size={13} />
                    </button>
                  </div>
                )
              }
              return (
                <div
                  key={n.path}
                  className={`case-item note-row ${active ? "active" : ""}`}
                  style={{ flexDirection: "row", alignItems: "center", gap: "var(--sp-2)" }}
                  role="button"
                  tabIndex={0}
                  aria-current={active ? "page" : undefined}
                  onClick={openThis}
                  onKeyDown={keyActivate(openThis)}
                >
                  <FileText size={13} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{n.name}</span>
                  <button
                    className="ghost-btn note-act"
                    title={t("shell.renameNote")}
                    aria-label={t("shell.renameNote")}
                    style={{ flex: "none" }}
                    onClick={(e) => { e.stopPropagation(); setRenameVal(n.name); setRenaming(n.path) }}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    className="ghost-btn note-act"
                    title={t("shell.deleteNote")}
                    aria-label={t("shell.deleteNoteNamed", { name: n.name })}
                    style={{ flex: "none" }}
                    onClick={(e) => { e.stopPropagation(); void deleteNote(n.path, n.name) }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )
            })}
          </div>
          <div style={{ padding: "var(--sp-1) var(--sp-2)", display: "flex", gap: "var(--sp-1)" }}>
            <input
              style={{ flex: 1, minWidth: 0 }}
              placeholder={t("shell.newNote")}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addNote()}
            />
            <button className="ghost-btn" style={{ flex: "none" }} aria-label={t("shell.addNote")} onClick={addNote}>
              <FilePlus2 size={14} />
            </button>
          </div>
        </>
      )}
    </nav>
  )
}
