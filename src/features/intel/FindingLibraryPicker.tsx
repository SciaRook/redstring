import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FindingTemplate } from "../../lib/api";
import { coerceSeverity, SEVERITY_COLOR } from "./types";
import { BookOpen, Search } from "lucide-react";

const optionId = (id: string) => `lib-opt-${id}`

export function FindingLibraryPicker({
  library,
  onPick,
}: {
  library: FindingTemplate[]
  onPick: (tpl: FindingTemplate) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const q = query.trim().toLowerCase()
  const shown = q
    ? library.filter((x) => `${x.title} ${x.cwe} ${x.cve} ${x.description}`.toLowerCase().includes(q))
    : library
  const activeIndex = shown.length > 0 ? Math.min(active, shown.length - 1) : -1
  const activeOption = activeIndex >= 0 ? shown[activeIndex] : undefined

  useEffect(() => {
    if (!open) return
    setActive(0)
    const ctrl = new AbortController()
    const { signal } = ctrl
    document.addEventListener(
      "mousedown",
      (e) => {
        if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setOpen(false)
      },
      { signal },
    )
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false) }, { signal })
    return () => ctrl.abort()
  }, [open])

  // Keep the highlighted row in view as the arrow keys move it
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" })
  }, [activeIndex])

  if (library.length === 0) return null

  const pick = (tpl: FindingTemplate) => {
    onPick(tpl)
    setOpen(false)
    setQuery("")
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, shown.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter" && activeOption) {
      e.preventDefault()
      pick(activeOption)
    }
  }

  return (
    <div className="lib-picker" ref={ref}>
      <button onClick={() => setOpen((v) => !v)}>
        <BookOpen size={13} /> {t("intel.findings.fromLibrary")}
      </button>
      {open && (
        <div className="lib-panel">
          <div className="lib-search">
            <Search size={13} />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls="lib-listbox"
              aria-autocomplete="list"
              aria-activedescendant={activeOption ? optionId(activeOption.id) : undefined}
              placeholder={t("intel.findings.searchLibrary")}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="lib-list" id="lib-listbox" role="listbox" ref={listRef}>
            {shown.length === 0 && <div className="hint lib-empty">{t("intel.findings.noMatches")}</div>}
            {shown.map((x, i) => (
              <button
                key={x.id}
                id={optionId(x.id)}
                role="option"
                aria-selected={i === activeIndex}
                data-active={i === activeIndex}
                className={`lib-item ${i === activeIndex ? "active" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(x)}
              >
                <span className="ring" style={{ background: SEVERITY_COLOR[coerceSeverity(x.severity)] }} />
                <span className="lib-item-title">{x.title}</span>
                {x.cwe && <span className="tag">{x.cwe}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
