import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FindingTemplate } from "../../lib/api";
import { Severity, SEVERITY_COLOR } from "./types";
import { BookOpen, Search } from "lucide-react";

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
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const ctrl = new AbortController()
    const { signal } = ctrl
    document.addEventListener(
      "mousedown",
      (e) => {
        if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setOpen(false)
      },
      { signal },
    )
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") setOpen(false)
      },
    { signal },
    )
    return () => ctrl.abort()
  }, [open])

  if (library.length === 0) return null

  const q = query.trim().toLowerCase()
  const shown = q
    ? library.filter((x) => `${x.title} ${x.cwe} ${x.cve}`.toLowerCase().includes(q))
    : library

  const pick = (tpl: FindingTemplate) => {
    onPick(tpl)
    setOpen(false)
    setQuery("")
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
              placeholder={t("intel.findings.searchLibrary")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="lib-list">
            {shown.length === 0 && <div className="hint lib-empty">{t("intel.findings.noMatches")}</div>}
            {shown.map((x) => (
              <button key={x.id} className="lib-item" onClick={() => pick(x)}>
                <span className="ring" style={{ background: SEVERITY_COLOR[(x.severity || "medium") as Severity] }} />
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
