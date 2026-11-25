import { useEffect, useState, useCallback } from "react"
import { listen } from "@tauri-apps/api/event"
import { useApp } from "./store/app"
import { useCanvas } from "./store/canvas"
import type { TabKind } from "./store/app"
import BootScreen from "./features/shell/BootScreen"
import SettingsPanel from "./features/settings/SettingsPanel"
import CommandPalette from "./features/search/CommandPalette"
import Explorer from "./features/shell/Explorer"
import { useIntel } from "./store/intel"
import { useActivity } from "./store/activity"
import { useTimeline } from "./store/timeline"
import { useObjectives } from "./store/objectives"
import { useCustody } from "./store/custody"
import { useChecklist } from "./store/checklist"
import NewCaseDialog from "./features/cases/NewCaseDialog"
import { createSampleCase } from "./features/cases/sampleCase"
import { errorMessage } from "./lib/errors"
import StatusBar from "./features/shell/StatusBar"
import { Toast, ToastKind } from "./features/shell/Toast"
import { methodologySurface, getView } from "./lib/views"
import { keyActivate } from "./lib/keyActivate"
import { useTranslation } from "react-i18next"
import {
  Settings as SettingsIcon, Search,
  PanelLeftClose, PanelLeft, X,
  PanelRightClose, PanelRight } from "lucide-react"

// Each holds one part of the open case
type CaseStore = {
  getState: () => { caseName: string; load: (caseName: string) => Promise<void> }
  setState: (partial: { caseName: string }) => void
}
const CASE_STORES: readonly CaseStore[] = [useCanvas, useIntel, useActivity, useTimeline, useObjectives, useCustody, useChecklist]

export default function App() {
  const app = useApp()
  const [showSettings, setShowSettings] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState<{ message: string; kind: ToastKind } | null>(null)
  const [sampleBusy, setSampleBusy] = useState(false)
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
    // Case folders added or removed in the data directory outside the app.
    const unlisten = listen("cases-changed", () => void useApp.getState().refreshCases())
    return () => void unlisten.then((off) => off())
  }, [])

  useEffect(() => {
    // Actions dispatched from the command palette.
    const onNew = () => setShowNew(true)
    const onSettings = () => setShowSettings(true)
    window.addEventListener("redstring:new-case", onNew)
    window.addEventListener("redstring:open-settings", onSettings)
    return () => {
      window.removeEventListener("redstring:new-case", onNew)
      window.removeEventListener("redstring:open-settings", onSettings)
    }
  }, [])

  useEffect(() => {
    if (app.current) {
      const name = app.current.meta.name
      for (const store of CASE_STORES) {
        store.getState().load(name).catch((error: unknown) => {
          // Release the case so no autosave replaces the file that failed to load
          if (store.getState().caseName === name) store.setState({ caseName: "" })
          setToast({ message: t("shell.caseLoadFailed", { message: errorMessage(error) }), kind: "error" })
        })
      }
    } else {
      useCanvas.setState({ caseName: "", nodes: [], edges: [], selected: null, selectedEdge: null, past: [], future: [] })
      useIntel.setState({ caseName: "", creds: [], findings: [] })
      useActivity.setState({ caseName: "", entries: [] })
      useTimeline.setState({ caseName: "", events: [] })
      useObjectives.setState({ caseName: "", objectives: [] })
      useCustody.setState({ caseName: "", items: [] })
      useChecklist.setState({ caseName: "", done: [] })
    }
  }, [app.current?.meta.name])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      const key = e.key.toLowerCase()

      if (key === "k") {
        e.preventDefault()
        useApp.getState().setPalette(true)
        return
      }

      // Undo/redo
      if ((key === "z" || key === "y") && useApp.getState().activeTab === "canvas") {
        e.preventDefault()
        if (e.shiftKey || key === "y") useCanvas.getState().redo()
        else useCanvas.getState().undo()
        return
      }

      // Ctrl/Cmd + 1..9 -> jump to rail views
      if (!e.shiftKey && /^[1-9]$/.test(e.key)) {
        const current = useApp.getState().current
        const view = current ? methodologySurface(current.meta.kind)[Number(e.key) - 1] : undefined
        if (view && current) {
          e.preventDefault()
          setShowSettings(false)
          useApp.getState().openTab({ id: view.kind, kind: view.kind, title: t(view.titleKey) })
        }
        return
      }

      // Ctrl/Cmd + W -> close the active tab
      if (key === "w") {
        const { activeTab, closeTab } = useApp.getState()
        if (activeTab) {
          e.preventDefault()
          closeTab(activeTab)
        }
        return
      }

      // Ctrl/Cmd + Tab -> cycle tabs
      if (e.key === "Tab") {
        const { tabs, activeTab, setActive } = useApp.getState()
        if (tabs.length > 1) {
          e.preventDefault()
          const i = tabs.findIndex((tb) => tb.id === activeTab)
          const n = e.shiftKey ? (i - 1 + tabs.length) % tabs.length : (i + 1) % tabs.length
          const nt = tabs[n]
          if (nt) setActive(nt.id)
        }
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [t])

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
