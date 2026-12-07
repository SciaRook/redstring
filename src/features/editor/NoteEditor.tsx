import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { fileToDataUrl } from "../../lib/file"
import CodeMirror, { ReactCodeMirrorRef } from "@uiw/react-codemirror"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { languages } from "@codemirror/language-data"
import { EditorView } from "@codemirror/view"
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { tags } from "@lezer/highlight"
import { api } from "../../lib/api"
import { errorMessage, unwrap } from "../../lib/errors"
import { noteKey } from "../../lib/caseData/client"
import { LoadState } from "../../lib/LoadState"
import type { ToastFn } from "../shell/Toast"
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app"
import { renderMarkdown } from "../../lib/markdown"
import { collectEmbeds } from "../../lib/noteEmbeds"
import { INSERT_INTO_NOTE } from "../../lib/appEvents"
import { Eye, Columns, Save } from "lucide-react"

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "var(--surface-0)", color: "var(--text)", height: "100%", fontSize: "var(--fz-md)" },
    ".cm-content": { fontFamily: "var(--mono)", padding: "0.857rem 1rem" },
    ".cm-gutters": { backgroundColor: "var(--surface-0)", color: "var(--muted-2)", border: "none" },
    ".cm-activeLine": { backgroundColor: "var(--active-line)" },
    "&.cm-focused": { outline: "none" },
    ".cm-cursor": { borderLeftColor: "var(--accent)" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, .cm-content ::selection": {
      backgroundColor: "var(--selection) !important",
    },
    // The built-in search/replace panel
    ".cm-panels": { backgroundColor: "var(--surface-1)", color: "var(--text)" },
    ".cm-panels.cm-panels-bottom": { borderTop: "1px solid var(--line)" },
    ".cm-panel.cm-search": { padding: "var(--sp-3)", fontSize: "var(--fz-md)", lineHeight: "2.1" },
    ".cm-search label": {
      color: "var(--text-2)",
      fontSize: "var(--fz-sm)",
      marginLeft: "var(--sp-2)",
      display: "inline-flex",
      alignItems: "center",
      gap: "0.3rem",
    },
    ".cm-textfield": {
      backgroundColor: "var(--surface-0)",
      border: "1px solid var(--line)",
      borderRadius: "var(--radius-sm)",
      color: "var(--text)",
      fontSize: "var(--fz-sm)",
      padding: "0.35rem 0.55rem",
      minWidth: "12rem",
    },
    ".cm-textfield:focus": { outline: "none", borderColor: "var(--accent)" },
    ".cm-button": {
      backgroundColor: "var(--surface-2)",
      backgroundImage: "none",
      border: "1px solid var(--line)",
      borderRadius: "var(--radius-sm)",
      color: "var(--text)",
      fontSize: "var(--fz-sm)",
      padding: "0.35rem 0.7rem",
      marginLeft: "var(--sp-1)",
      cursor: "pointer",
    },
    ".cm-button:hover": { backgroundColor: "var(--surface-3)" },
    ".cm-search input[type=checkbox]": { width: "0.95rem", height: "0.95rem", margin: "0" },
    ".cm-search button[name=close]": {
      color: "var(--text-2)",
      cursor: "pointer",
      fontSize: "var(--fz-xl)",
      padding: "0 var(--sp-2)",
    },
    ".cm-search button[name=close]:hover": { color: "var(--text)" },
  },
  { dark: true }
)

const markdownHighlight = HighlightStyle.define([
  { tag: tags.heading, color: "var(--text)", fontWeight: "600" },
  { tag: [tags.link, tags.url], color: "var(--blue)", textDecoration: "underline" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.monospace, color: "var(--warn)" },
  { tag: tags.quote, color: "var(--text-2)", fontStyle: "italic" },
  { tag: [tags.processingInstruction, tags.meta], color: "var(--muted-2)" },
])

export default function NoteEditor({ path, onToast }: { path: string; onToast: ToastFn }) {
  const { t } = useTranslation()
  const { current, nameIndex, settings, markDirty, setCursor, cursors } = useApp()
  const note = useQuery({ queryKey: noteKey(path), queryFn: async () => unwrap(await api.readNote(path)), gcTime: 0 })
  const [value, setValue] = useState("")
  const [loadedAt, setLoadedAt] = useState(0)
  const [mode, setMode] = useState<"split" | "preview">("split")
  const [saved, setSaved] = useState(true)
  const [embeds, setEmbeds] = useState<Map<string, string>>(new Map())
  const ref = useRef<ReactCodeMirrorRef>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const previewScroll = useRef(0)
  const saveTimer = useRef<number | undefined>(undefined)
  const ready = loadedAt !== 0

  if (note.status === "success" && note.dataUpdatedAt !== loadedAt) {
    setLoadedAt(note.dataUpdatedAt)
    setValue(note.data)
    setSaved(true)
  }

  // Keep the preview aligned to where the editor is scrolled
  const syncPreview = useCallback(() => {
    const scroller = ref.current?.view?.scrollDOM
    const pv = previewRef.current
    if (!scroller || !pv) return
    const editorMax = scroller.scrollHeight - scroller.clientHeight
    const ratio = editorMax > 0 ? scroller.scrollTop / editorMax : 0
    pv.scrollTop = ratio * (pv.scrollHeight - pv.clientHeight)
  }, [])

  const doSave = useCallback(
    (text: string) => {
      void api.writeNote(path, text).then((result) => {
        if (result.status === "error") {
          onToast(errorMessage(result.error), "error")
          return
        }
        setSaved(true)
        markDirty(path, false)
      })
    },
  [path, markDirty, onToast]
  )

  const onChange = useCallback(
    (text: string) => {
      if (!ready) return
      setValue(text)
      setSaved(false)
      markDirty(path, true)
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => doSave(text), 900)
    },
    [path, ready, doSave, markDirty]
  )

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
    }
  }, [])

  useEffect(() => {
    const onInsert = (e: Event) => {
      const text = (e as CustomEvent<string>).detail
      const view = ref.current?.view
      if (!view || !ready) return
      const pos = view.state.selection.main.head
      view.dispatch({ changes: { from: pos, insert: text }, selection: { anchor: pos + text.length } })
      view.focus()
    }
    window.addEventListener(INSERT_INTO_NOTE, onInsert)
    return () => window.removeEventListener(INSERT_INTO_NOTE, onInsert)
  }, [ready])

  const onPaste = useCallback(
    async (e: React.ClipboardEvent) => {
      if (!current) return
      const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"))
      if (!item) return
      e.preventDefault()
      const file = item.getAsFile()
      if (!file) return
      const dataUrl = await fileToDataUrl(file)
      const saved = await api.saveImage(current.meta.name, dataUrl)
      if (saved.status === "error") {
        onToast(errorMessage(saved.error), "error")
        return
      }
      const view = ref.current?.view
      if (view) {
        const pos = view.state.selection.main.head
        const insert = `![[${saved.data}]]`
        view.dispatch({ changes: { from: pos, insert }, selection: { anchor: pos + insert.length } })
        onChange(view.state.doc.toString())
      }
    },
    [current, onChange, onToast]
  )

  useEffect(() => {
    if (!settings) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      const readNote = async (p: string) => {
        const r = await api.readNote(p)
        return r.status === "ok" ? r.data : null
      }
      void collectEmbeds(value, nameIndex, current?.notes, readNote).then((m) => {
        if (!cancelled) setEmbeds(m)
      })
    }, 200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [value, nameIndex, settings, current])

  const preview = settings
    ? renderMarkdown(value, {
        vaultRoot: settings.vaultRoot,
        caseDir: current?.dir ?? "",
        resolveImage: (n) => (current ? resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), settings.vaultRoot, n) : null),
        resolveNote: (t) => resolveNote(nameIndex, t, current?.notes),
        embeds,
      })
    : ""

  useLayoutEffect(() => {
    const pv = previewRef.current
    if (pv) pv.scrollTop = previewScroll.current
  }, [preview])

  // Re-align the preview to the editor only when toggling split/preview
  useLayoutEffect(() => {
    syncPreview()
  }, [mode, syncPreview])

  const startLine = cursors[path]
  if (note.status === "error") return <LoadState error={note.error} />

  return (
    <div className="main u-flex-1">
      <div className="toolbar">
        <span className="mono toolbar-path">{path}</span>
        <span className="spacer" />
        <span className="pill">{saved ? t("note.saved") : t("note.editing")}</span>
        <button className="icon-btn" onClick={() => setMode(mode === "split" ? "preview" : "split")}>
          {mode === "split" ? <Eye size={14} /> : <Columns size={14} />}
          {mode === "split" ? t("note.preview") : t("note.split")}
        </button>
        <button className="icon-btn" onClick={() => doSave(value)}>
          <Save size={14} /> {t("note.save")}
        </button>
      </div>
      <div className={`editor-wrap ${mode === "preview" ? "single" : ""}`}>
        {mode === "split" && ready && (
          <div className="cm-host" onPaste={onPaste}>
            <CodeMirror
              ref={ref}
              value={value}
              theme={theme}
              extensions={[
                markdown({ base: markdownLanguage, codeLanguages: languages }),
                syntaxHighlighting(markdownHighlight),
                EditorView.lineWrapping,
              ]}
              onChange={onChange}
              onUpdate={(u) => {
                if (u.selectionSet) {
                  const line = u.state.doc.lineAt(u.state.selection.main.head).number
                  setCursor(path, line)
                }
              }}
              onCreateEditor={(view) => {
                view.scrollDOM.addEventListener("scroll", syncPreview, { passive: true })
                if (startLine && startLine > 1) {
                  const line = Math.min(startLine, view.state.doc.lines)
                  const pos = view.state.doc.line(line).from
                  view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: "center" }) })
                }
              }}
              basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }}
            />
          </div>
        )}
        <div
          ref={previewRef}
          className="preview"
          onScroll={(e) => {
            previewScroll.current = e.currentTarget.scrollTop
          }}
          dangerouslySetInnerHTML={{ __html: preview }}
        />
      </div>
    </div>
  )
}
