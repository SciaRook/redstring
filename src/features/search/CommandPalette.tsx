import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { openUrl } from "@tauri-apps/plugin-opener"
import { api, Hit } from "../../lib/api";
import { useApp } from "../../store/app";

const FILTERS = ["all", "note", "case", "code", "reference"] as const

function highlight(snippet: string) {
  const parts = snippet.split(/[\u0002\u0003]/)
  return parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))
}

export default function CommandPalette() {
  const { t } = useTranslation()
  const { paletteOpen, setPalette, openTab, settings } = useApp()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all")
  const [hits, setHits] = useState<Hit[]>([])
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounce = useRef<number | undefined>(undefined)
  const prevFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (paletteOpen) {
      prevFocus.current = document.activeElement as HTMLElement | null
      setTimeout(() => inputRef.current?.focus(), 10)
    } else {
      setQuery("")
      setHits([])
      setSel(0)
      prevFocus.current?.focus?.()
      prevFocus.current = null
    }
  }, [paletteOpen])

  useEffect(() => {
    if (!paletteOpen) return
    if (debounce.current) window.clearTimeout(debounce.current)
    if (!query.trim()) {
      setHits([])
      return
    }
    debounce.current = window.setTimeout(() => {
      api.search(query, filter).then((h) => {
        setHits(h)
        setSel(0)
      })
    }, 140)
  }, [query, filter, paletteOpen])

  const open = useCallback(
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

  if (!paletteOpen) return null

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
              setSel((s) => Math.min(s + 1, hits.length - 1))
            } else if (e.key === "ArrowUp") {
              e.preventDefault()
              setSel((s) => Math.max(s - 1, 0))
            } else if (e.key === "Enter" && hits[sel]) {
              if (e.shiftKey) openInObsidian(hits[sel])
              else open(hits[sel])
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
          {hits.map((h, i) => (
            <div
              key={`${h.path}-${h.line}-${i}`}
              className={`result ${i === sel ? "sel" : ""}`}
              onMouseEnter={() => setSel(i)}
              onClick={() => open(h)}
            >
              <div className="r-head">
                <span className="r-title">{h.title}</span>
                {h.heading && <span className="r-path">{h.heading}</span>}
                <span className="spacer" />
                <span className="pill">{h.inCode ? "code" : h.kind}</span>
              </div>
              <div className="r-path">{h.path}</div>
              <div className="r-snip">{highlight(h.snippet)}</div>
            </div>
          ))}
          {query && hits.length === 0 && <div className="result">{t("palette.noMatches")}</div>}
        </div>
      </div>
    </div>
  )
}
