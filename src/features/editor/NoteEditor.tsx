import { useEffect, useRef, useState, useCallback } from "react"
import { useTranslation } from "react-i18next"
import CodeMirror, { ReactCodeMirrorRef } from "@uiw/react-codemirror"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { languages } from "@codemirror/language-data"
import { EditorView } from "@codemirror/view"
import { api } from "../../lib/api"
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app"
import { renderMarkdown } from "../../lib/markdown"
import { Eye, Columns, Save } from "lucide-react"

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "var(--surface-0)", color: "var(--text)", height: "100%", fontSize: "0.964rem" },
    ".cm-content": { fontFamily: "var(--mono)", padding: "0.857rem 1rem" },
    ".cm-gutters": { backgroundColor: "var(--surface-0)", color: "var(--muted-2)", border: "none" },
    ".cm-activeLine": { backgroundColor: "var(--surface-1)" },
    "&.cm-focused": { outline: "none" },
    ".cm-cursor": { borderLeftColor: "var(--accent)" }
  },
  { dark: true }
)

export default function NoteEditor({ path }: { path: string }) {
  const { t } = useTranslation()
  const { current, nameIndex, settings, markDirty, setCursor, cursors } = useApp()
  const [value, setValue] = useState("")
  const [mode, setMode] = useState<"split" | "preview">("split")
  const [saved, setSaved] = useState(true)
  const [ready, setReady] = useState(false)
  const ref = useRef<ReactCodeMirrorRef>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const loadedPath = useRef("")

  useEffect(() => {
    let active = true
    setReady(false)
    api.readNote(path).then((text) => {
      if (active) {
        setValue(text)
        setSaved(true)
        loadedPath.current = path
        setReady(true)
      }
    })
    return () => {
      active = false;
    }
  }, [path])

  const doSave = useCallback(
    (text: string) => {
      void api.writeNote(path, text).then(() => {
        setSaved(true)
        markDirty(path, false)
      })
    },
  [path, markDirty]
  )

  const onChange = useCallback(
    (text: string) => {
      if (loadedPath.current !== path) return
      setValue(text)
      setSaved(false)
      markDirty(path, true)
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => doSave(text), 900)
    },
    [path, doSave, markDirty]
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
      if (!view || loadedPath.current !== path) return
      const pos = view.state.selection.main.head
      view.dispatch({ changes: { from: pos, insert: text }, selection: { anchor: pos + text.length } })
      view.focus()
    }
    window.addEventListener("redstring:insert", onInsert)
    return () => window.removeEventListener("redstring:insert", onInsert)
  }, [path, onChange])

  const onPaste = useCallback(
    async (e: React.ClipboardEvent) => {
      if (!current) return
      const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"))
      if (!item) return
      e.preventDefault()
      const file = item.getAsFile()
      if (!file) return
      const dataUrl: string = await new Promise((res) => {
        const r = new FileReader()
        r.onload = () => res(r.result as string)
        r.readAsDataURL(file)
      })
      const name = await api.saveImage(current.meta.name, dataUrl)
      const view = ref.current?.view
      if (view) {
        const pos = view.state.selection.main.head
        const insert = `![[${name}]]`
        view.dispatch({ changes: { from: pos, insert }, selection: { anchor: pos + insert.length } })
        onChange(view.state.doc.toString())
      }
    },
    [current, onChange]
  )

  const preview = settings
    ? renderMarkdown(value, {
        vaultRoot: settings.vaultRoot,
        caseDir: current?.dir ?? "",
        resolveImage: (n) => (current ? resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), n) : null),
        resolveNote: (t) => resolveNote(nameIndex, t),
      })
    : ""

  const startLine = cursors[path]

  return (
    <div className="main" style={{ flex: 1 }}>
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
              extensions={[markdown({ base: markdownLanguage, codeLanguages: languages }), EditorView.lineWrapping]}
              onChange={onChange}
              onUpdate={(u) => {
                if (u.selectionSet) {
                  const line = u.state.doc.lineAt(u.state.selection.main.head).number
                  setCursor(path, line)
                }
              }}
              onCreateEditor={(view) => {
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
        <div className="preview" dangerouslySetInnerHTML={{ __html: preview }} />
      </div>
    </div>
  )
}
