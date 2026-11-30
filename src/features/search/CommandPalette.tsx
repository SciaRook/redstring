import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { openUrl } from "@tauri-apps/plugin-opener"
import { api, Hit } from "../../lib/api";
import { unwrap } from "../../lib/errors";
import { useApp } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useCaseDoc } from "../../lib/caseData/caseDoc";
import { CREDENTIALS, FINDINGS } from "../../lib/caseData/docs";
import { RAIL_VIEWS } from "../../lib/views";
import type { TabKind } from "../../lib/viewKinds";
import { NEW_CASE, OPEN_SETTINGS } from "../../lib/appEvents";
import { buildPaletteItems, filterItems, PaletteItem } from "./paletteItems";

const FILTERS = ["all", "note", "case", "code", "reference"] as const
// Wait for a pause in typing for this long before searching
const SEARCH_DELAY_MS = 140

type Entry = { kind: "item"; item: PaletteItem } | { kind: "hit"; hit: Hit }

function highlight(snippet: string) {
  const parts = snippet.split(/[\u0002\u0003]/)
  return parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))
}

export default function CommandPalette() {
  const { t } = useTranslation()
  const { paletteOpen, setPalette, openTab, settings, cases, current } = useApp()
  const { nodes } = useCanvas()
  const findings = useCaseDoc(FINDINGS).data ?? []
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const [query, setQuery] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all")
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const prevFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (paletteOpen) {
      prevFocus.current = document.activeElement as HTMLElement | null
      setTimeout(() => inputRef.current?.focus(), 10)
    } else {
      setQuery("")
      setSel(0)
      prevFocus.current?.focus?.()
      prevFocus.current = null
    }
  }, [paletteOpen])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchTerm(query.trim())
      setSel(0)
    }, SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  // Notes change while the app runs, a repeated search needs to ask the index again
  const search = useQuery({
    queryKey: ["search", searchTerm, filter],
    queryFn: async () => unwrap(await api.search(searchTerm, filter)),
    enabled: paletteOpen && searchTerm !== "",
    staleTime: 0,
  })
  const hits: Hit[] = query.trim() && searchTerm ? (search.data ?? []) : []

  const openView = useCallback(
    (kind: TabKind) => {
      const v = RAIL_VIEWS.find((x) => x.kind === kind)
      openTab({ id: kind, kind, title: v ? t(v.titleKey) : kind })
      setPalette(false)
    },
    [openTab, setPalette, t]
  )

  const selectHost = useCallback(
    (id: string) => {
      openView("canvas")
      useCanvas.getState().select(id)
    },
    [openView]
  )

  const items = buildPaletteItems({
    t,
    cases,
    currentCase: current?.meta.name ?? null,
    nodes,
    findings,
    creds,
    openView,
    openCase: (name) => {
      setPalette(false)
      void useApp.getState().openCase(name)
    },
    selectHost,
    openIntel: () => openView("intel"),
    newCase: () => {
      setPalette(false)
      window.dispatchEvent(new CustomEvent(NEW_CASE))
    },
    openSettings: () => {
      setPalette(false)
      window.dispatchEvent(new CustomEvent(OPEN_SETTINGS))
    },
  })

  const localItems = filter === "all" ? filterItems(items, query) : []
  const entries: Entry[] = [
    ...localItems.map((item): Entry => ({ kind: "item", item })),
    ...hits.map((hit): Entry => ({ kind: "hit", hit })),
  ]
  const active = entries.length ? Math.min(Math.max(sel, 0), entries.length - 1) : 0

  const openHit = useCallback(
    (hit: Hit) => {
      if (hit.path.startsWith("@ref/")) {
        openTab({ id: hit.path, kind: "reference", title: hit.title, path: hit.path })
      } else {
        openTab({ id: hit.path, kind: "note", title: hit.title, path: hit.path })
        useApp.getState().setCursor(hit.path, hit.line)
      }
      setPalette(false)
    },
    [openTab, setPalette]
  )

  const openInObsidian = useCallback(
    (hit: Hit) => {
      if (!settings || hit.path.startsWith("@ref/")) return
      const vault = settings.vaultRoot.split(/[\\/]/).pop() ?? ""
      const file = encodeURIComponent(hit.path)
      void openUrl(`obsidian://open?vault=${encodeURIComponent(vault)}&file=${file}`)
    },
    [settings]
  )

  const runEntry = useCallback(
    (e: Entry | undefined, obsidian: boolean) => {
      if (!e) return
      if (e.kind === "item") e.item.run()
      else if (obsidian) openInObsidian(e.hit)
      else openHit(e.hit)
    },
    [openHit, openInObsidian]
  )

  if (!paletteOpen) return null

  let lastGroup = ""
  return (
    <div className="palette-backdrop" onClick={() => setPalette(false)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={t("palette.aria")} onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          placeholder={t("palette.placeholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault()
              setSel((s) => Math.min(s + 1, entries.length - 1))
            } else if (e.key === "ArrowUp") {
              e.preventDefault()
              setSel((s) => Math.max(s - 1, 0))
            } else if (e.key === "Enter") {
              runEntry(entries[active], e.shiftKey)
            } else if (e.key === "Tab") {
              e.preventDefault()
              const i = FILTERS.indexOf(filter)
              const next = FILTERS[(i + 1) % FILTERS.length]
              if (next) setFilter(next)
            } else if (e.key === "Escape") {
              e.preventDefault()
              setPalette(false)
            }
          }}
        />
        <div className="palette-filters">
          {FILTERS.map((f) => (
            <span key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
              {t(`palette.filter.${f}`)}
            </span>
          ))}
          <span className="spacer" />
          <span className="hint">
            <span className="kbd">Tab</span> {t("palette.filterHint")} . <span className="kbd">Shift+Enter</span> Obsidian
          </span>
        </div>
        <div className="results">
          {entries.map((e, i) => {
            const group = e.kind === "item" ? `palette.group.${e.item.group}` : "palette.group.search"
            const header = group !== lastGroup ? ((lastGroup = group), t(group)) : null
            return (
              <div key={e.kind === "item" ? e.item.id : `${e.hit.path}-${e.hit.line}-${i}`}>
                {header && <div className="palette-group">{header}</div>}
                {e.kind === "item" ? (
                  <div
                    className={`result ${i === active ? "sel" : ""}`}
                    onMouseEnter={() => setSel(i)}
                    onClick={() => e.item.run()}
                  >
                    <div className="r-head">
                      <span className="r-title">{e.item.label}</span>
                      {e.item.sub && <span className="r-path">{e.item.sub}</span>}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`result ${i === active ? "sel" : ""}`}
                    onMouseEnter={() => setSel(i)}
                    onClick={() => openHit(e.hit)}
                  >
                    <div className="r-head">
                      <span className="r-title">{e.hit.title}</span>
                      {e.hit.heading && <span className="r-path">{e.hit.heading}</span>}
                      <span className="spacer" />
                      <span className="pill">{e.hit.inCode ? "code" : e.hit.kind}</span>
                    </div>
                    <div className="r-path">{e.hit.path}</div>
                    <div className="r-snip">{highlight(e.hit.snippet)}</div>
                  </div>
                )}
              </div>
            )
          })}
          {query && entries.length === 0 && <div className="result">{t("palette.noMatches")}</div>}
        </div>
      </div>
    </div>
  )
}
