import { useEffect, useState, useCallback } from "react"
import { events } from "./lib/api"
import { useApp } from "./store/app"
import { useCanvas } from "./store/canvas"
import type { TabKind } from "./store/app"
import BootScreen from "./features/shell/BootScreen"
import SettingsPanel from "./features/settings/SettingsPanel"
import CommandPalette from "./features/search/CommandPalette"
import Explorer from "./features/shell/Explorer"
import NewCaseDialog from "./features/cases/NewCaseDialog"
import { createSampleCase } from "./features/cases/sampleCase"
import { errorMessage } from "./lib/errors"
import { useSaveFailures } from "./lib/caseData/saveFailures"
import StatusBar from "./features/shell/StatusBar"
import { Toast, ToastKind } from "./features/shell/Toast"
import { methodologySurface, getView } from "./lib/views"
import { keyActivate } from "./lib/keyActivate"
import { installExternalLinkHandler } from "./lib/externalLinks"
import { installWikiLinkHandler } from "./lib/wikiLinks"
import { useGlobalShortcuts } from "./features/shell/useGlobalShortcuts"
import { NEW_CASE, OPEN_SETTINGS } from "./lib/appEvents"
import { useTranslation } from "react-i18next"
import {
  Settings as SettingsIcon, Search,
  PanelLeftClose, PanelLeft, X,
  PanelRightClose, PanelRight } from "lucide-react"

const EXPLORER_KEY = "rs.explorer"
const INSPECTOR_KEY = "rs.inspector"

export default function App() {
  const app = useApp()
  const [showSettings, setShowSettings] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [dragTab, setDragTab] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; kind: ToastKind } | null>(null)
  const [sampleBusy, setSampleBusy] = useState(false)
  const { t } = useTranslation()

  const [explorerCollapsed, setExplorerCollapsed] = useState(() => {
    try { return localStorage.getItem(EXPLORER_KEY) === "collapsed" } catch { return false }
  })
  const toggleExplorer = (v: boolean) => {
    setExplorerCollapsed(v)
    try { localStorage.setItem(EXPLORER_KEY, v ? "collapsed" : "open") } catch {}
  }

  const [inspectorOpen, setInspectorOpen] = useState(() => {
    try { return localStorage.getItem(INSPECTOR_KEY) !== "closed" } catch { return true }
  })
  const toggleInspector = () => {
    setInspectorOpen((v) => {
      const nv = !v
      try { localStorage.setItem(INSPECTOR_KEY, nv ? "open" : "closed") } catch {}
      return nv
    })
  }

  useEffect(() => {
    void app.init()
  }, [])

  useEffect(() => installExternalLinkHandler(), [])
  useEffect(() => installWikiLinkHandler(), [])

  useEffect(() => {
    // Case folders added or removed in the data directory outside the app
    const unlisten = events.casesChanged.listen(() => void useApp.getState().refreshCases())
    return () => void unlisten.then((off) => off())
  }, [])

  useEffect(() => {
    // Actions dispatched from the command palette
    const onNew = () => setShowNew(true)
    const onSettings = () => setShowSettings(true)
    window.addEventListener(NEW_CASE, onNew)
    window.addEventListener(OPEN_SETTINGS, onSettings)
    return () => {
      window.removeEventListener(NEW_CASE, onNew)
      window.removeEventListener(OPEN_SETTINGS, onSettings)
    }
  }, [])

  useEffect(() => {
    if (!app.current) {
      useCanvas.setState({ caseName: "", nodes: [], edges: [], selected: null, selectedEdge: null, past: [], future: [] })
      return
    }
    void useCanvas.getState().load(app.current.meta.name).then((loadError) => {
      if (loadError) setToast({ message: t("shell.canvasLoadFailed", { message: loadError }), kind: "error" })
    })
  }, [app.current?.meta.name])

  useEffect(() => {
    return useSaveFailures.subscribe(({ failures }, previous) => {
      const added = failures.find((f) => !previous.failures.some((p) => p.caseName === f.caseName && p.part === f.part))
      if (!added) return
      const message = t("shell.saveFailed", { part: t(`caseParts.${added.part}`), message: added.message })
      setToast({ message, kind: "error" })
    })
  }, [t])

  const closeSettings = useCallback(() => setShowSettings(false), [])
  useGlobalShortcuts(closeSettings)

  const showToast = useCallback((message: string, kind: ToastKind = "ok") => {
    setToast({ message, kind})
  }, [])

  const loadSample = async () => {
    setSampleBusy(true)
    try {
      const name = await createSampleCase()
      await app.refreshCases()
      await app.openCase(name)
    } catch (e) {
      showToast(errorMessage(e), "error")
    } finally {
      setSampleBusy(false)
    }
  }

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
        <div className="center first-run">
          <h2><span className="brand-red" style={{ color: "var(--brand)" }}>Red</span>String</h2>
          <p className="hint">{t("shell.emptyHint")}</p>
          <div className="first-run-actions">
            <button className="primary u-flex-none" onClick={() => setShowNew(true)}>
              {t("shell.createFirstCase")}
            </button>
            <button className="u-flex-none" disabled={sampleBusy} onClick={() => void loadSample()}>
              {t("shell.loadSample")}
            </button>
          </div>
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
          methodologySurface(app.current.meta.kind).map((v) => {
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
                  className={`tab ${active ? "active" : ""} ${dragTab && dragTab !== tab.id ? "drop-target" : ""}`}
                  role="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => app.setActive(tab.id)}
                  onKeyDown={keyActivate(() => app.setActive(tab.id))}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move"
                    e.dataTransfer.setData("text/plain", tab.id)
                    setDragTab(tab.id)
                  }}
                  onDragEnd={() => setDragTab(null)}
                  onDragOver={(e) => {
                    if (dragTab) e.preventDefault()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const from = e.dataTransfer.getData("text/plain") || dragTab
                    if (from) app.moveTab(from, tab.id)
                    setDragTab(null)
                  }}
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
