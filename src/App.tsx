import { useEffect, useState, useCallback } from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"
import { useApp } from "./store/app"
import { useCanvas } from "./store/canvas"
import type { TabKind } from "./store/app"
import { api } from "./lib/api"
import SettingsPanel from "./features/settings/SettingsPanel"
import CommandPalette from "./features/search/CommandPalette"
import { useIntel } from "./store/intel"
import { useActivity } from "./store/activity"
import NewCaseDialog from "./features/cases/NewCaseDialog"
import { RAIL_VIEWS, getView } from "./lib/views"
import { useTranslation } from "react-i18next"
import {
  Plus, Settings as SettingsIcon, Search,
  FileText, FilePlus2, Trash2, PanelLeftClose, PanelLeft } from "lucide-react"
import { ask } from "@tauri-apps/plugin-dialog"

const keyActivate = (fn: () => void) => (e: ReactKeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault()
    fn()
  }
}

export default function App() {
  const app = useApp()
  const canvas = useCanvas()
  const [showSettings, setShowSettings] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState("")
  const [newNote, setNewNote] = useState("")
  const { t } = useTranslation()

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem("rs.sidebar") === "collapsed" } catch { return false }
  })
  const toggleSidebar = (v: boolean) => {
    setSidebarCollapsed(v)
    try { localStorage.setItem("rs.sidebar", v ? "collapsed" : "open") } catch {}
  }

  useEffect(() => {
    void app.init()
  }, [])

  useEffect(() => {
    if (app.current) {
      void canvas.load(app.current.meta.name)
      void useIntel.getState().load(app.current.meta.name)
      void useActivity.getState().load(app.current.meta.name)
    }
  }, [app.current?.meta.name])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        app.setPalette(true)
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "y") && app.activeTab === "canvas") {
        e.preventDefault()
        if (e.shiftKey || e.key === "y") canvas.redo()
        else canvas.undo()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [app.activeTab])

  const showToast = useCallback((m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(""), 3500)
  }, [])

  const addNote = async () => {
    if (!app.current || !newNote.trim()) return
    try {
      const path = await api.addNote(app.current.meta.name, newNote.trim(), true)
      await app.reloadNotes()
      app.openTab({ id: path, kind: "note", title: newNote.trim(), path })
      setNewNote("")
    } catch (e) {
      showToast(String(e))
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
      showToast(`Deleted ${name}`)
    } catch (e) {
      showToast(String(e))
    }
  }

  const openFixed = (id: string, title: string) => {
    if (!app.current) return
    app.openTab({ id, kind: id as TabKind, title })
  }

  const renderView = () => {
    if (showSettings) {
      return <SettingsPanel />
    }
    if (!app.current) {
      return (
        <div className="center">
          <h2><span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String</h2>
          <p className="hint">Create or open a case from the left to begin.</p>
        </div>
      )
    }
    const tab = app.tabs.find((tb) => tb.id === app.activeTab)
    if (!tab) return <div className="center">{t("shell.noTab")}</div>
    const def = getView(tab.kind)
    if (!def || (def.needsPath && !tab.path)) {
      return (
        <div className="center">
          <h2>{tab.title}</h2>
          <p className="hint">{t("shell.notBuilt")}</p>
        </div>
      )
    }
    return def.render({ path: tab.path, onToast: showToast, methodologyKind: app.current.meta.kind })
  }

  return (
    <div className="app" data-sidebar={sidebarCollapsed ? "collapsed" : "open"}>
      {sidebarCollapsed && (
        <button className="icon-btn sidebar-expand" title="Show sidebar" onClick={() => toggleSidebar(false)}>
          <PanelLeft size={16} />
        </button>
      )}
      <nav className="sidebar" aria-label="Workspace">
        <div className="brand">
          <img src="/RedStringLogo.svg" className="brand-logo" alt="" />
          <span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String
          <button className="icon-btn sidebar-toggle" title="Collapse sidebar" onClick={() => toggleSidebar(true)}>
            <PanelLeftClose size={14} />
          </button>
        </div>
        <div className="sidebar-section">
          Cases
          <button className="icon-btn" style={{ padding: "0.143rem 0.429rem" }} aria-label="New case" onClick={() => setShowNew(true)}>
            <Plus size={13} />
          </button>
        </div>
        <div className="case-list">
          {app.cases.map((c) => {
            const active = app.current?.meta.name === c.name && !showSettings
            const openThis = () => {
              setShowSettings(false)
              void app.openCase(c.name)
            }
            return (
              <div
                key={c.name}
                className={`case-item ${active ? "active" : ""}`}
                style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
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
                  className="icon-btn"
                  title="Delete case"
                  aria-label={`Delete case ${c.name}`}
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
          {app.cases.length === 0 && <div className="hint" style={{ padding: "0.714rem" }}>No cases yet.</div>}
        </div>

        {app.current && !showSettings && (
          <>
            <div className="sidebar-section">Workspace</div>
            <div style={{ padding: "0 0.571rem" }}>
              {RAIL_VIEWS.map((v) => {
                const active = app.activeTab === v.kind
                return (
                  <div
                    key={v.kind}
                    className={`case-item ${active ? "active" : ""}`}
                    style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
                    role="button"
                    tabIndex={0}
                    aria-current={active ? "page" : undefined}
                    onClick={() => openFixed(v.kind, t(v.titleKey))}
                    onKeyDown={keyActivate(() => openFixed(v.kind, t(v.titleKey)))}
                  >
                    <v.icon size={14} />
                    {t(v.titleKey)}
                  </div>
                )
              })}
            </div>
            <div className="sidebar-section">Notes</div>
            <div className="case-list" style={{ flex: "0 1 auto", maxHeight: "15.714rem" }}>
              {app.current.notes.map((n) => {
                const active = app.activeTab === n.path
                const openThis = () => app.openTab({ id: n.path, kind: "note", title: n.name, path: n.path })
                return (
                  <div
                    key={n.path}
                    className={`case-item ${active ? "active" : ""}`}
                    style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
                    role="button"
                    tabIndex={0}
                    aria-current={active ? "page" : undefined}
                    onClick={openThis}
                    onKeyDown={keyActivate(openThis)}
                  >
                    <FileText size={13} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.name}</span>
                  </div>
                )
              })}
            </div>
            <div style={{ padding: "0.286rem 0.571rem", display: "flex", gap: "0.429rem" }}>
              <input
                style={{ flex: 1, minWidth: 0 }}
                placeholder="New note"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addNote()}
              />
              <button className="icon-btn" style={{ flex: "none" }} aria-label="Add note" onClick={addNote}>
                <FilePlus2 size={14} />
              </button>
            </div>
          </>
        )}

        <div className="sidebar-foot">
          <button className="icon-btn" style={{ flex: 1 }} onClick={() => app.setPalette(true)}>
            <Search size={14} /> Search
          </button>
          <button
            className={`icon-btn ${showSettings ? "primary" : ""}`}
            style={{ flex: "none" }}
            aria-label="Settings"
            aria-pressed={showSettings}
            onClick={() => setShowSettings((v) => !v)}
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </nav>

      <main className="main">
        {app.current && !showSettings && (
          <div className="tabbar">
            {app.tabs.map((tab) => {
              const active = app.activeTab === tab.id
              return (
                <div
                  key={tab.id}
                  className={`tab ${active ? "active": ""}`}
                  role="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => app.setActive(tab.id)}
                  onKeyDown={keyActivate(() => app.setActive(tab.id))}
                >
                  <span>{getView(tab.kind)?.rail ? t(getView(tab.kind)!.titleKey) : tab.title}</span>
                  <button
                    className="x"
                    aria-label={`Close ${tab.title}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      app.closeTab(tab.id)
                    }}
                  >
                    x
                  </button>
                </div>
              )
            })}
          </div>
        )}
        {renderView()}
      </main>
      {showNew && <NewCaseDialog onClose={() => setShowNew(false)} />}
      <CommandPalette />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
