// This handles app-wide Ctrl/Cmd keyboard shortcuts
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { useApp } from "../../store/app"
import { useCanvas } from "../../store/canvas"
import { methodologySurface } from "../../lib/views"

export function useGlobalShortcuts(closeSettings: () => void): void {
  const { t } = useTranslation()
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

      if ((key === "z" || key === "y") && useApp.getState().activeTab === "canvas") {
        e.preventDefault()
        if (e.shiftKey || key === "y") useCanvas.getState().redo()
        else useCanvas.getState().undo()
        return
      }

      if (!e.shiftKey && /^[1-9]$/.test(e.key)) {
        const current = useApp.getState().current
        const view = current ? methodologySurface(current.meta.kind)[Number(e.key) - 1] : undefined
        if (view && current) {
          e.preventDefault()
          closeSettings()
          useApp.getState().openTab({ id: view.kind, kind: view.kind, title: t(view.titleKey) })
        }
        return
      }

      if (key === "w") {
        const { activeTab, closeTab } = useApp.getState()
        if (activeTab) {
          e.preventDefault()
          closeTab(activeTab)
        }
        return
      }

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
  }, [t, closeSettings])
}
