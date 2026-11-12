import { useTheme, Theme } from "../../store/theme"
import { useEffect, useState } from "react"
import { ask, open } from "@tauri-apps/plugin-dialog"
import { useApp } from "../../store/app"
import { api, Settings, ReferenceSource } from "../../lib/api"
import { FolderOpen, RefreshCw, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { LOCALES, setLocale } from "../../lib/i18n"

function Language() {
  const { t, i18n } = useTranslation()
  return (
    <div style={{ marginTop: "var(--sp-5)" }}>
      <h3>{t("settings.language.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)"}}>
        {t("settings.language.hint")}
      </div>
      <select value={i18n.language} onChange={(e) => setLocale(e.target.value)} style={{ maxWidth: "14rem" }}>
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id}>{l.label}</option>
        ))}
      </select>
    </div>
  )
}

function Appearance() {
  const theme = useTheme((s) => s.theme)
  const setTheme = useTheme((s) => s.setTheme)
  const opts: { v: Theme; label: string }[] = [
    { v: "system", label: "System" },
    { v: "light", label: "Light" },
    { v: "dark", label: "Dark" },
  ]
  return (
    <div style={{ marginTop: "1.429rem" }}>
      <h3>Appearance</h3>
      <div className="hint" style={{ marginBottom: "0.714rem" }}>
        Colour theme. System follows your operating system.
      </div>
      <div className="row">
        {opts.map((o) => (
          <button
            key={o.v}
            className={theme === o.v ? "primary" : ""}
            style={{ flex: "none" }}
            onClick={() => setTheme(o.v)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function DataPrivacy() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const deleteAllCases = useApp((s) => s.deleteAllCases)

  const exportAll = async () => {
    const dir = await open({ directory: true })
    if (typeof dir !== "string") return
    setBusy(true)
    setMsg("")
    try {
      const path = await api.exportAll(dir)
      setMsg(`Exported all cases to ${path}`)
    } catch (e) {
      setMsg(String(e))
    }
    setBusy(false)
  }

  const deleteAll = async () => {
    const ok1 = await ask("Delete ALL cases? This permanently removes every case and all its notes, credentials, and findings from your disk.", { title: "Delete all cases", kind: "warning" })
    if (!ok1) return
    const ok2 = await ask("This cannot be undone. If you want a copy, export first. Really erase every case?", { title: "Confirm erase", kind: "warning" })
    if (!ok2) return
    setBusy(true)
    setMsg("")
    try {
      const n = await deleteAllCases()
      setMsg(`Erased ${n} case${n === 1 ? "": "s"}`)
    } catch (e) {
      setMsg(String(e))
    }
    setBusy(false)
  }

  return (
    <div style={{ marginTop: "1.429rem" }}>
      <h3>Data and privacy</h3>
      <div className="hint" style={{ marginBottom: "0.714rem" }}>
        Export a single zip of every case and all of its data, for a backup or a portable copy to take with you.
      </div>
      {msg && <div className="pill ok" style={{ display: "block", marginBottom: "0.571rem" }}>{msg}</div>}
      <button className="icon-btn" disabled={busy} onClick={exportAll}>
        <FolderOpen size={13} /> {busy ? "Exporting" : "Export all cases"}
      </button>
      <button className="icon-btn" style={{ marginLeft: "0.571rem" }} disabled={busy} onClick={deleteAll}>
        <Trash2 size={13} /> Delete all cases
      </button>
    </div>
  )
}

function ReferenceManager() {
  const [sources, setSources] = useState<ReferenceSource[]>([])
  const [busy, setBusy] = useState("")
  const [msg, setMsg] = useState("")

  const refresh = () => api.referenceSources().then(setSources)
  useEffect(() => {
    void refresh()
  }, [])

  const sync = async (id: string) => {
    setBusy(id)
    setMsg("")
    try {
      const n = await api.syncReference(id)
      setMsg(`${id}: indexed ${n} files`)
      await refresh()
    } catch (e) {
      setMsg(String(e))
    }
    setBusy("")
  }

  const remove = async (id: string) => {
    setBusy(id)
    try {
      await api.removeReference(id)
      await refresh()
    } catch (e) {
      setMsg(String(e))
    }
    setBusy("")
  }

  return (
    <div style={{ marginTop: "1.429rem" }}>
      <h3>Reference library</h3>
      <div className="hint" style={{ marginBottom: "0.714rem" }}>
        Clone open source pentest references to your machine and search them offline with Ctrl+K. Content is fetched on
        demand and never shipped with the app. Each source keeps its own license, shown below. Sync before an exam, while
        online.
      </div>
      {msg && <div className="pill ok" style={{ display: "block", marginBottom: "0.571rem" }}>{msg}</div>}
      {sources.map((s) => (
        <div key={s.id} className="row" style={{ alignItems: "center", padding: "0.5rem 0", borderTop: "1px solid var(--line)" }}>
          <div style={{ flex: 1 }}>
            <div>
              <strong>{s.name}</strong> {s.synced && <span className="pill ok">{s.files} files</span>}
            </div>
            <div className="hint mono">{s.url}</div>
            <div className="hint">{s.license}</div>
          </div>
          <button className="icon-btn" style={{ flex: "none" }} disabled={busy === s.id} onClick={() => sync(s.id)}>
            <RefreshCw size={13} /> {busy === s.id ? "Working" : s.synced ? "Update" : "Sync"}
          </button>
          {s.synced && (
            <button className="icon-btn" style={{ flex: "none" }} disabled={busy === s.id} onClick={() => remove(s.id)}>
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

function Row({
  label,
  value,
  onChange,
  pick,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  pick?: () => void
}) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="row">
        <input className="mono" value={value} onChange={(e) => onChange(e.target.value)} />
        {pick && (
          <button className="icon-btn" style={{ flex: "none" }} onClick={pick}>
            <FolderOpen size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

export default function SettingsPanel() {
  const { settings, saveSettings, env } = useApp()
  const [draft, setDraft] = useState<Settings | null>(settings)
  const [savedMsg, setSavedMsg] = useState(false)

  if (!draft) return <div className="panel">Loading...</div>
  const up = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch })

  const pickDir = async (key: keyof Settings) => {
    const dir = await open({ directory: true, defaultPath: draft.vaultRoot })
    if (typeof dir === "string") up({ [key]: dir } as Partial<Settings>)
  }

  return (
    <div className="panel" style={{ maxWidth: "48.571rem" }}>
      <h2>Settings</h2>
      <div className="row" style={{ marginBottom: "0.857rem" }}>
        <span className={`pill ${env?.vaultExists ? "ok" : "warn"}`}>
          vault {env?.vaultExists ? "found" : "missing"}
        </span>
        <span className={`pill ${env?.pandoc ? "ok": "warn"}`}>pandoc {env?.pandoc ? "found" : "missing"}</span>
      </div>
      <Row label="Vault root" value={draft.vaultRoot} onChange={(v) => up({ vaultRoot: v })} pick={() => pickDir("vaultRoot")} />
      <Row label="Data directory (optional)" value={draft.dataDir} onChange={(v) => up({ dataDir: v })} pick={() => pickDir("dataDir")} />
      <div className="hint">
        Where cases are stored. Empty keeps them inside the vault (current behaviour). Set a path to store cases independently of any Obsidian vault. Global search and in-note image previews for out-of-vault cases will be implemented with the vault plugin.
      </div>
      <div className="row">
        <Row label="Cases dir (in vault)" value={draft.casesDir} onChange={(v) => up({ casesDir: v })} />
        <Row label="Attachments dir" value={draft.attachmentsDir} onChange={(v) => up({ attachmentsDir: v })} />
      </div>
      <Row label="User rules dir (in vault)" value={draft.userRulesDir} onChange={(v) => up({ userRulesDir: v })} />
      <div className="row">
        <Row label="OSCP ID" value={draft.oscpId} onChange={(v) => up({ oscpId: v })} />
        <Row label="Author" value={draft.author} onChange={(v) => up({ author: v })} />
      </div>
      <Row label="pandoc path" value={draft.pandocPath} onChange={(v) => up({ pandocPath: v })} />
      <div className="field">
        <label>Index roots (relative to vault, one per line, empty means whole vault)</label>
        <textarea
          rows={3}
          className="mono"
          value={draft.indexRoots.join("\n")}
          onChange={(e) => up({ indexRoots: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
        />
      </div>
      {!env?.pandoc && (
        <div className="pill warn" style={{ display: "block" }}>
          pandoc is needed for PDF export. Install with winget install JohnMacFarlane.Pandoc
        </div>
      )}
      <div className="row" style={{ justifyContent: "flex-end", marginTop: "0.857rem" }}>
        {savedMsg && <span className="pill ok" style={{ flex: "none" }}>saved</span>}
        <button
          className="primary"
          style={{ flex: "none" }}
          onClick={async () => {
            await saveSettings(draft)
            setSavedMsg(true)
            setTimeout(() => setSavedMsg(false), 1500)
          }}
        >
          Save settings
        </button>
      </div>
      <Appearance />
      <Language />
      <DataPrivacy />
      <ReferenceManager />
    </div>
  )
}
