import { errorMessage } from "../../lib/errors"
import { useTheme, Theme } from "../../store/theme"
import { useEffect, useState } from "react"
import { ask, open } from "@tauri-apps/plugin-dialog"
import { openPath } from "@tauri-apps/plugin-opener"
import { useApp } from "../../store/app"
import { api, Settings, ReferenceSource, PackSummary } from "../../lib/api"
import { FolderOpen, RefreshCw, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { LOCALES, setLocale } from "../../lib/i18n"
import { useCanvasPrefs } from "../../store/canvasPrefs"
import { EdgeRouting, EdgeKind } from "../canvas/types"

function Language() {
  const { t, i18n } = useTranslation()
  return (
    <section className="settings-group">
      <h3>{t("settings.language.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)"}}>{t("settings.language.hint")}</div>
      <select value={i18n.language} onChange={(e) => setLocale(e.target.value)} style={{ maxWidth: "14rem" }}>
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id}>{l.label}</option>
        ))}
      </select>
    </section>
  )
}

function Appearance() {
  const { t } = useTranslation()
  const theme = useTheme((s) => s.theme)
  const setTheme = useTheme((s) => s.setTheme)
  const opts: { v: Theme; label: string }[] = [
    { v: "system", label: t("settings.theme.system") },
    { v: "light", label: t("settings.theme.light") },
    { v: "dark", label: t("settings.theme.dark") },
  ]
  return (
    <section className="settings-group">
      <h3>{t("settings.appearance.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.appearance.hint")}</div>
      <div className="row">
        {opts.map((o) => (
          <button key={o.v} className={theme === o.v ? "primary" : ""} style={{ flex: "none" }} onClick={() => setTheme(o.v)}>
            {o.label}
          </button>
        ))}
      </div>
    </section>
  )
}

function CanvasDefaults() {
  const { t } = useTranslation()
  const { edgeRouting, edgeRoutingByKind, setEdgeRouting, setEdgeRoutingForKind } = useCanvasPrefs()
  const kinds: EdgeKind[] = ["network", "pivot", "tunnel"]
  const options: EdgeRouting[] = ["curved", "straight", "bent", "microchip"]
  return (
    <section className="settings-group">
      <h3>{t("settings.canvas.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.canvas.hint")}</div>
      <div className="field">
        <label>{t("settings.canvas.edgeRouting")}</label>
        <select value={edgeRouting} onChange={(e) => setEdgeRouting(e.target.value as EdgeRouting)} style={{ maxWidth: "14rem" }}>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
      <label className="hint">{t("settings.canvas.byKind")}</label>
      <div className="row">
        {kinds.map((k) => (
          <div className="field" key={k}>
            <label>{k}</label>
            <select value={edgeRoutingByKind[k] ?? ""} onChange={(e) => setEdgeRoutingForKind(k, e.target.value as EdgeRouting | "")}>
              <option value="">default</option>
              {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        ))}
      </div>
    </section>
  )
}

function DataPrivacy() {
  const { t } = useTranslation()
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
      setMsg(t("settings.privacy.exported", { path }))
    } catch (e) {
      setMsg(errorMessage(e))
    }
    setBusy(false)
  }

  const deleteAll = async () => {
    const ok1 = await ask(t("settings.privacy.confirm1"), { title: t("settings.privacy.confirm1Title"), kind: "warning" })
    if (!ok1) return
    const ok2 = await ask(t("settings.privacy.confirm2"), { title: t("settings.privacy.confirm2Title"), kind: "warning" })
    if (!ok2) return
    setBusy(true)
    setMsg("")
    try {
      const n = await deleteAllCases()
      setMsg(t("settings.privacy.erased", { n }))
    } catch (e) {
      setMsg(errorMessage(e))
    }
    setBusy(false)
  }

  return (
    <section className="settings-group">
      <h3>{t("settings.privacy.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.privacy.hint")}</div>
      {msg && <div className="pill ok" style={{ display: "block", marginBottom: "var(--sp-2)" }}>{msg}</div>}
      <div className="row">
        <button className="icon-btn" style={{ flex: "none" }} disabled={busy} onClick={exportAll}>
          <FolderOpen size={13} /> {busy ? t("settings.privacy.exporting") : t("settings.privacy.exportAll")}
        </button>
        <button className="icon-btn" style={{ flex: "none" }} disabled={busy} onClick={deleteAll}>
          <Trash2 size={13} /> {t("settings.privacy.deleteAll")}
        </button>
      </div>
    </section>
  )
}

function ReferenceManager() {
  const { t } = useTranslation()
  const [sources, setSources] = useState<ReferenceSource[]>([])
  const [busy, setBusy] = useState("")
  const [msg, setMsg] = useState("")

  const refresh = () => api.referenceSources().then(setSources)
  useEffect(() => { void refresh() }, [])

  const sync = async (id: string) => {
    setBusy(id)
    setMsg("")
    try {
      const n = await api.syncReference(id)
      setMsg(t("settings.reference.indexed", { id, n }))
      await refresh()
    } catch (e) {
      setMsg(errorMessage(e))
    }
    setBusy("")
  }

  const remove = async (id: string) => {
    setBusy(id)
    try {
      await api.removeReference(id)
      await refresh()
    } catch (e) {
      setMsg(errorMessage(e))
    }
    setBusy("")
  }

  return (
    <section className="settings-group">
      <h3>{t("settings.reference.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.reference.hint")}</div>
      {msg && <div className="pill ok" style={{ display: "block", marginBottom: "var(--sp-2)" }}>{msg}</div>}
      {sources.map((s) => (
        <div key={s.id} className="ref-source">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div>
              <strong>{s.name}</strong> {s.synced && <span className="pill ok">{t("settings.reference.files", { n: s.files })}</span>}
            </div>
            <div className="hint mono">{s.url}</div>
            <div className="hint">{s.license}</div>
          </div>
          <button className="icon-btn" style={{ flex: "none" }} disabled={busy === s.id} onClick={() => sync(s.id)}>
            <RefreshCw size={13} /> {busy === s.id ? t("settings.reference.working") : s.synced ? t("settings.reference.update") : t("settings.reference.sync")}
          </button>
          {s.synced && (
            <button className="icon-btn" style={{ flex: "none" }} disabled={busy === s.id} onClick={() => remove(s.id)}>
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ))}
    </section>
  )
}

function PackManager() {
  const { t } = useTranslation()
  const [packs, setPacks] = useState<PackSummary[]>([])
  const [err, setErr] = useState("")
  const [msg, setMsg] = useState("")
  const refresh = () => api.listPacks().then(setPacks)
  useEffect(() => { void refresh() }, [])

  const openFolder = async () => {
    try {
      await openPath(await api.pluginsDir())
    } catch (e) {
      setErr(errorMessage(e))
    }
  }

  const createExample = async () => {
    setErr("")
    setMsg("")
    try {
      await api.createExamplePack()
      setMsg(t("settings.packs.created"))
      await refresh()
    } catch (e) {
      setErr(errorMessage(e))
    }
  }

  return (
    <section className="settings-group">
      <h3>{t("settings.packs.title")}</h3>
      <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.packs.hint")}</div>
      {err && <div className="pill warn" style={{ display: "block", marginBottom: "var(--sp-2)" }}>{err}</div>}
      {msg && <div className="pill ok" style={{ display: "block", marginBottom: "var(--sp-2)" }}>{msg}</div>}
      <div className="row" style={{ marginBottom: "var(--sp-2)" }}>
        {packs.length === 0 && (
          <button className="primary" style={{ flex: "none" }} onClick={createExample}>
            {t("settings.packs.createExample")}
          </button>
        )}
        <button className="icon-btn" style={{ flex: "none" }} onClick={openFolder}>
          <FolderOpen size={13} /> {t("settings.packs.openFolder")}
        </button>
      </div>
      {packs.length === 0 && (
        <div className="hint">{t("settings.packs.emptyTitle")} {t("settings.packs.emptyBody")}</div>
      )}
      {packs.map((p) => (
        <div key={p.dir} className="ref-source">
          <div style={{ flex: 1, minWidth: 0 }}>
            {p.error ? (
              <>
                <div><strong className="mono">{p.dir}</strong> <span className="pill warn">{t("settings.packs.broken")}</span></div>
                <div className="hint mono">{p.error}</div>
              </>
            ) : (
              <>
                <div>
                  <strong>{p.name || p.id}</strong> <span className="tag">{p.kind}</span>
                  {p.version && <span className="hint"> v{p.version}</span>}
                </div>
                {p.description && <div className="hint">{p.description}</div>}
                {p.author && <div className="hint">{p.author}</div>}
              </>
            )}
          </div>
        </div>
      ))}
    </section>
  )
}

function Row({ label, value, onChange, pick, }: { label: string; value: string; onChange: (v: string) => void; pick?: () => void}) {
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
  const { t } = useTranslation()
  const { settings, saveSettings, env } = useApp()
  const [draft, setDraft] = useState<Settings | null>(settings)
  const [savedMsg, setSavedMsg] = useState(false)

  if (!draft) return <div className="panel">{t("common.loading")}</div>
  const up = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch })

  const pickDir = async (key: keyof Settings) => {
    const dir = await open({ directory: true, defaultPath: draft.vaultRoot })
    if (typeof dir === "string") up({ [key]: dir } as Partial<Settings>)
  }

  return (
    <div className="panel">
      <div className="settings">
        <h2>{t("settings.title")}</h2>

        <section className="settings-group">
          <h3>{t("settings.storage.title")}</h3>
          <div className="settings-badges">
            <span className={`pill ${env?.vaultExists ? "ok" : "warn"}`}>
              {env?.vaultExists ? t("settings.vaultFound") : t("settings.vaultMissing")}
            </span>
            <span className={`pill ${env?.pandoc ? "ok": "warn"}`}>
              {env?.pandoc ? t("settings.pandocFound") : t("settings.pandocMissing")}
            </span>
          </div>
          <Row label={t("settings.vaultRoot")} value={draft.vaultRoot} onChange={(v) => up({ vaultRoot: v })} pick={() => pickDir("vaultRoot")} />
          <Row label={t("settings.dataDir")} value={draft.dataDir} onChange={(v) => up({ dataDir: v })} pick={() => pickDir("dataDir")} />
          <div className="hint">{t("settings.storageHint")}</div>
          <div className="row">
            <Row label={t("settings.casesDir")} value={draft.casesDir} onChange={(v) => up({ casesDir: v })} />
            <Row label={t("settings.attachmentsDir")} value={draft.attachmentsDir} onChange={(v) => up({ attachmentsDir: v })} />
          </div>
          <Row label={t("settings.userRulesDir")} value={draft.userRulesDir} onChange={(v) => up({ userRulesDir: v })} />
          <div className="field">
            <label>{t("settings.indexRoots")}</label>
            <textarea rows={3} className="mono" value={draft.indexRoots.join("\n")}
              onChange={(e) => up({ indexRoots: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} />
          </div>
        </section>

        <section className="settings-group">
          <h3>{t("settings.reporting.title")}</h3>
          <div className="row">
            <Row label={t("settings.oscpId")} value={draft.oscpId} onChange={(v) => up({ oscpId: v })} />
            <Row label={t("settings.author")} value={draft.author} onChange={(v) => up({ author: v })} />
          </div>
          <Row label={t("settings.pandocPath")} value={draft.pandocPath} onChange={(v) => up({ pandocPath: v })} />
          {!env?.pandoc && <div className="pill warn" style={{ display: "block" }}>{t("settings.pandocWarn")}</div>}
        </section>

        <section className="settings-group">
          <h3>{t("settings.listener.title")}</h3>
          <div className="hint" style={{ marginBottom: "var(--sp-2)" }}>{t("settings.listener.hint")}</div>
          <div className="row">
            <Row label={t("settings.lhost")} value={draft.lhost} onChange={(v) => up({ lhost: v})} />
            <Row label={t("settings.lport")} value={draft.lport} onChange={(v) => up({ lport: v})} />
          </div>
        </section>

        <div className="settings-save">
          {savedMsg && <span className="pill ok" style={{ flex: "none" }}>{t("settings.saved")}</span>}
          <button className="primary" style={{ flex: "none" }} onClick={async () => {
            await saveSettings(draft)
            setSavedMsg(true)
            setTimeout(() => setSavedMsg(false), 1500)
          }}>
            {t("settings.save")}
          </button>
        </div>

        <Appearance />
        <CanvasDefaults />
        <Language />
        <DataPrivacy />
        <ReferenceManager />
        <PackManager />
      </div>
    </div>
  )
}
