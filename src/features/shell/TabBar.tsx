import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { useApp } from "../../store/app"
import { getView } from "../../lib/views"
import { keyActivate } from "../../lib/keyActivate"

export default function TabBar() {
  const { t } = useTranslation()
  const app = useApp()
  const stripRef = useRef<HTMLDivElement>(null)
  const [dragTab, setDragTab] = useState<string | null>(null)
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null)

  const measure = () => {
    const el = stripRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    if (scrollWidth <= clientWidth + 1) return setThumb(null)
    setThumb({ left: (scrollLeft / scrollWidth) * 100, width: (clientWidth / scrollWidth) * 100 })
  }

  // Remeasure the indicator whenever the set of tabs changes
  useEffect(measure, [app.tabs])

  // Keep active tab in view then remeasure
  useEffect(() => {
    stripRef.current?.querySelector(".tab.active")?.scrollIntoView({ block: "nearest", inline: "nearest" })
    measure()
  }, [app.activeTab])

  // Vertical scroll -> horizontal scroll
  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.deltaY) return
      el.scrollLeft += e.deltaY
      e.preventDefault()
      measure()
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("resize", measure)
    return () => {
      el.removeEventListener("wheel", onWheel)
      window.removeEventListener("resize", measure)
    }
  }, [])

  return (
    <div className="tab-strip-wrap">
      <div className="tab-strip" ref={stripRef} onScroll={measure}>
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
      </div>
      {thumb && <div className="tab-scroll-indicator" style={{ left: `${thumb.left}%`, width: `${thumb.width}%` }} />}
    </div>
  )
}
