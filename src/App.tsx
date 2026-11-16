import { errorMessage } from "./lib/errors"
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
import StatusBar from "./features/shell/StatusBar"
import { RAIL_VIEWS, getView } from "./lib/views"
import { useTranslation } from "react-i18next"
import {
  Plus, Settings as SettingsIcon, Search,
  FileText, FilePlus2, Trash2, PanelLeftClose, PanelLeft, X,
  PanelRightClose, PanelRight } from "lucide-react"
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

  const [explorerCollapsed, setExplorerCollapsed] = useState(() => {
    try { return localStorage.getItem("rs.explorer") === "collapsed" } catch { return false }
  })
  const toggleExplorer = (v: boolean) => {
    setExplorerCollapsed(v)
    try { localStorage.setItem("rs.explorer", v ? "collapsed" : "open") } catch {}
  }

  const [inspectorOpen, setInspectorOpen] = useState(() => {
    try { return localStorage.getItem("rs.inspector") !== "closed" } catch { return true }
  })
  const toggleInspector = () => {
    setInspectorOpen((v) => {
      const nv = !v
      try { localStorage.setItem("rs.inspector", nv ? "open" : "closed") } catch {}
      return nv
    })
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
      showToast(errorMessage(e))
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
      showToast(errorMessage(e))
    }
  }

  const openFixed = (id: string, title: string) => {
    if (!app.current) return
    app.openTab({ id, kind: id as TabKind, title })
  }

  const activeTab = app.tabs.find((tb) => tb.id === app.activeTab)
  const activeDef = activeTab ? getView(activeTab.kind) : undefined
  const hasInspector = !!app.current && !showSettings && !!activeDef?.inspector

  const renderView = () => {
    if (showSettings) {
      return <SettingsPanel />
    }
    if (!app.current) {
      return (
        <div className="center">
          <h2><span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String</h2>
          <p className="hint">{t("shell.emptyHint")}</p>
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
    <div className="app" data-explorer={explorerCollapsed ? "collapsed" : "open"}>
      <nav className="rail" aria-label={t("shell.workspace")}>
        <img src="/RedStringLogo.svg" className="rail-logo" alt="" />
        <button
          className="rail-btn"
          title={explorerCollapsed ? t("shell.showExplorer") : t("shell.hideExplorer")}
          aria-label={explorerCollapsed ? t("shell.showExplorer") : t("shell.hideExplorer")}
          onClick={() => toggleExplorer(!explorerCollapsed)}
          >
            {explorerCollapsed ? <PanelLeft size={14} /> : <PanelLeftClose size={18} />}
        </button>
        {app.current &&
          RAIL_VIEWS.map((v) => {
            const active = !showSettings && app.activeTab === v.kind
            return (
              <button
                key={v.kind}
                className={`rail-btn ${active ? "active" : ""}`}
                title={t(v.titleKey)}
                aria-label={t(v.titleKey)}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setShowSettings(false)
                  openFixed(v.kind, t(v.titleKey))
                }}
              >
                <v.icon size={18} />
              </button>
            )
          })}
        <div className="rail-spacer" />
        <button className="rail-btn" title={t("shell.search")} aria-label={t("shell.search")} onClick={() => app.setPalette(true)}>
          <Search size={18} />
        </button>
        <button
          className={`rail-btn ${showSettings ? "active" : ""}`}
          title={t("shell.settings")}
          aria-label={t("shell.settings")}
          aria-pressed={showSettings}
          onClick={() => setShowSettings((s) => !s)}
        >
          <SettingsIcon size={18} />
        </button>
      </nav>

      <nav className="explorer" aria-label={t("shell.explorer")}>
        <div className="explorer-section">
          {t("shell.cases")}
          <button className="ghost-btn" aria-label={t("cases.new.title")} onClick={() => setShowNew(true)}>
            <Plus size={14} />
          </button>
        </div>
        <div className="case-list" style={{ flex: 1 }}>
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
                return (
                  <div
                    key={n.path}
                    className={`case-item ${active ? "active" : ""}`}
                    style={{ flexDirection: "row", alignItems: "center", gap: "var(--sp-2)" }}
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

      <main className="main">
        {app.current && !showSettings && (
          <div className="tabbar">
            {app.tabs.map((tab) => {
              const active = app.activeTab === tab.id
              const def = getView(tab.kind)
              const title = def?.rail ? t(def.titleKey) : tab.title
              return (
                <div
                  key={tab.id}
                  className={`tab ${active ? "active": ""}`}
                  role="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => app.setActive(tab.id)}
                  onKeyDown={keyActivate(() => app.setActive(tab.id))}
                >
                  <span>{title}</span>
                  <button
                    className="x"
                    aria-label={t("shell.closeTab", { title })}
                    onClick={(e) => {
                      e.stopPropagation()
                      app.closeTab(tab.id)
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              )
            })}
            {hasInspector && (
              <button
                className="ghost-btn tabbar-tool"
                title={inspectorOpen ? t("shell.hideInspector") : t("shell.showInspector")}
                aria-label={inspectorOpen ? t("shell.hideInspector") : t("shell.showInspector")}
                aria-pressed={inspectorOpen}
                onClick={toggleInspector}
              >
                {inspectorOpen ? <PanelRightClose size={16} /> : <PanelRight size={16} />}
              </button>
            )}
          </div>
        )}
        {hasInspector ? (
          <div className="work">
            <div className="work-main">{renderView()}</div>
            {inspectorOpen && activeDef!.inspector!()}
          </div>
        ) : (
          renderView()
        )}
      </main>
      <StatusBar />
      {showNew && <NewCaseDialog onClose={() => setShowNew(false)} />}
      <CommandPalette />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
