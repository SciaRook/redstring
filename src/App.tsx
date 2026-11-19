import { useEffect, useState, useCallback } from "react"
import { useApp } from "./store/app"
import { useCanvas } from "./store/canvas"
import type { TabKind } from "./store/app"
import BootScreen from "./features/shell/BootScreen"
import SettingsPanel from "./features/settings/SettingsPanel"
import CommandPalette from "./features/search/CommandPalette"
import Explorer from "./features/shell/Explorer"
import { useIntel } from "./store/intel"
import { useActivity } from "./store/activity"
import NewCaseDialog from "./features/cases/NewCaseDialog"
import StatusBar from "./features/shell/StatusBar"
import { Toast, ToastKind } from "./features/shell/Toast"
import { RAIL_VIEWS, getView } from "./lib/views"
import { keyActivate } from "./lib/keyActivate"
import { useTranslation } from "react-i18next"
import {
  Settings as SettingsIcon, Search,
  PanelLeftClose, PanelLeft, X,
  PanelRightClose, PanelRight } from "lucide-react"

export default function App() {
  const app = useApp()
  const canvas = useCanvas()
  const [showSettings, setShowSettings] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState<{ message: string; kind: ToastKind } | null>(null)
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

  const showToast = useCallback((message: string, kind: ToastKind = "ok") => {
    setToast({ message, kind})
  }, [])

  const openFixed = (id: TabKind, title: string) => {
    if (!app.current) return
    app.openTab({ id, kind: id, title })
  }

  const activeTab = app.tabs.find((tb) => tb.id === app.activeTab)
  const activeDef = activeTab ? getView(activeTab.kind) : undefined
  const inspector = !app.current || showSettings ? undefined : activeDef?.inspector
  const hasInspector = !!inspector

  const renderView = () => {
    if (showSettings) {
      return <SettingsPanel />
    }
    const tab = app.tabs.find((tb) => tb.id === app.activeTab)
    const def = tab ? getView(tab.kind) : undefined
    // Note and reference views are path-based and open without a case.
    if (tab?.path && def?.needsPath) {
      return def.render({ path: tab.path, onToast: showToast, methodologyKind: app.current?.meta.kind ?? "generic" })
    }
    if (!app.current) {
      return (
        <div className="center">
          <h2><span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String</h2>
          <p className="hint">{t("shell.emptyHint")}</p>
        </div>
      )
    }
    if (!tab) return <div className="center">{t("shell.noTab")}</div>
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

      <Explorer
        showSettings={showSettings}
        onShowSettings={setShowSettings}
        onNewCase={() => setShowNew(true)}
        onToast={showToast}
      />

      <main className="main">
        {app.tabs.length > 0 && !showSettings && (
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
            {inspectorOpen && inspector && inspector()}
          </div>
        ) : (
          renderView()
        )}
      </main>
      <StatusBar />
      {showNew && <NewCaseDialog onClose={() => setShowNew(false)} />}
      <CommandPalette />
      <BootScreen />
      {toast && <Toast message={toast.message} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  )
}
