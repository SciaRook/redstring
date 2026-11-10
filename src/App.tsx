import { useEffect, useState, useCallback } from "react"
import { useApp } from "./store/app"
import { useCanvas } from "./store/canvas"
import type { TabKind } from "./store/app"
import { api } from "./lib/api"
import SettingsPanel from "./features/settings/SettingsPanel"
import NoteEditor from "./features/editor/NoteEditor"
import NetworkCanvas from "./features/canvas/NetworkCanvas"
import CommandPalette from "./features/search/CommandPalette"
import CommandGenerator from "./features/commands/CommandGenerator"
import PayloadGenerator from "./features/payloads/PayloadGenerator"
import IntelView from "./features/intel/IntelView"
import Dashboard from "./features/dashboard/Dashboard"
import ReferenceViewer from "./features/search/ReferenceViewer"
import { useIntel } from "./store/intel"
import { useActivity } from "./store/activity"
import NewCaseDialog from "./features/cases/NewCaseDialog"
import ReportBuilder from "./features/report/ReportBuilder"
import { Plus, Settings as SettingsIcon, Search, Network, Terminal as TermIcon, FileText, FilePlus2, Skull, KeyRound, LayoutDashboard, Trash2, PanelLeftClose, PanelLeft } from "lucide-react"
import { ask } from "@tauri-apps/plugin-dialog"

const FIXED: { id: string; title: string; icon: typeof Network }[] = [
  { id: "dashboard", title: "Dashboard", icon: LayoutDashboard },
  { id: "canvas", title: "Canvas", icon: Network },
  { id: "commands", title: "Commands", icon: TermIcon },
  { id: "payloads", title: "Payloads", icon: Skull },
  { id: "intel", title: "Intel", icon: KeyRound },
  { id: "report", title: "Report", icon: FileText },
]

export default function App() {
  const app = useApp()
  const canvas = useCanvas()
  const [showSettings, setShowSettings] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState("")
  const [newNote, setNewNote] = useState("")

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
    const tab = app.tabs.find((t) => t.id === app.activeTab)
    if (!tab) return <div className="center">No tab open</div>
    if (tab.kind === "note" && tab.path) return <NoteEditor key={tab.path} path={tab.path} />
    if (tab.kind === "reference" && tab.path) return <ReferenceViewer key={tab.path} path={tab.path} />
    if (tab.kind === "dashboard") return <Dashboard />
    if (tab.kind === "canvas") return <NetworkCanvas />
    if (tab.kind === "commands") return <CommandGenerator onToast={showToast} />
    if (tab.kind === "payloads") return <PayloadGenerator onToast={showToast} />
    if (tab.kind === "intel") return <IntelView />
    if (tab.kind === "report") return <ReportBuilder onToast={showToast} />
    return (
      <div className="center">
        <h2>{tab.title}</h2>
        <p className="hint">This view isn't built yet.</p>
      </div>
    )
  }

  return (
    <div className="app" data-sidebar={sidebarCollapsed ? "collapsed" : "open"}>
      {sidebarCollapsed && (
        <button className="icon-btn sidebar-expand" title="Show sidebar" onClick={() => toggleSidebar(false)}>
          <PanelLeft size={16} />
        </button>
      )}
      <div className="sidebar">
        <div className="brand">
          <img src="/RedStringLogo.svg" className="brand-logo" alt="" />
          <span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String
          <button className="icon-btn sidebar-toggle" title="Collapse sidebar" onClick={() => toggleSidebar(true)}>
            <PanelLeftClose size={14} />
          </button>
        </div>
        <div className="sidebar-section">
          Cases
          <button className="icon-btn" style={{ padding: "0.143rem 0.429rem" }} onClick={() => setShowNew(true)}>
            <Plus size={13} />
          </button>
        </div>
        <div className="case-list">
          {app.cases.map((c) => (
            <div
              key={c.name}
              className={`case-item ${app.current?.meta.name === c.name && !showSettings ? "active" : ""}`}
              style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
              onClick={() => {
                setShowSettings(false)
                void app.openCase(c.name)
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "0.143rem", flex: 1, minWidth: 0 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                <span className="kind">{c.kind}</span>
              </div>
              <button
                className="icon-btn"
                title="Delete case"
                style={{ flex: "none" }}
                onClick={(e) => {
                  e.stopPropagation()
                  void deleteCase(c.name)
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {app.cases.length === 0 && <div className="hint" style={{ padding: "0.714rem" }}>No cases yet.</div>}
        </div>

        {app.current && !showSettings && (
          <>
            <div className="sidebar-section">Workspace</div>
            <div style={{ padding: "0 0.571rem" }}>
              {FIXED.map((f) => (
                <div
                  key={f.id}
                  className={`case-item ${app.activeTab === f.id ? "active" : ""}`}
                  style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
                  onClick={() => openFixed(f.id, f.title)}
                >
                  <f.icon size={14} />
                  {f.title}
                </div>
              ))}
            </div>
            <div className="sidebar-section">Notes</div>
            <div className="case-list" style={{ flex: "0 1 auto", maxHeight: "15.714rem" }}>
              {app.current.notes.map((n) => (
                <div
                  key={n.path}
                  className={`case-item ${app.activeTab === n.path ? "active" : ""}`}
                  style={{ flexDirection: "row", alignItems: "center", gap: "0.571rem" }}
                  onClick={() => app.openTab({ id: n.path, kind: "note", title: n.name, path: n.path })}
                >
                  <FileText size={13} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.name}</span>
                </div>
              ))}
            </div>
            <div style={{ padding: "0.286rem 0.571rem", display: "flex", gap: "0.429rem" }}>
              <input
                style={{ flex: 1, minWidth: 0 }}
                placeholder="New note"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addNote()}
              />
              <button className="icon-btn" style={{ flex: "none" }} onClick={addNote}>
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
            onClick={() => setShowSettings((v) => !v)}
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </div>

      <div className="main">
        {app.current && !showSettings && (
          <div className="tabbar">
            {app.tabs.map((t) => (
              <div key={t.id} className={`tab ${app.activeTab === t.id ? "active": ""}`} onClick={() => app.setActive(t.id)}>
                <span>{t.title}</span>
                <span
                  className="x"
                  onClick={(e) => {
                    e.stopPropagation()
                    app.closeTab(t.id)
                  }}
                >
                  x
                </span>
              </div>
            ))}
          </div>
        )}
        {renderView()}
      </div>
      {showNew && <NewCaseDialog onClose={() => setShowNew(false)} />}
      <CommandPalette />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
