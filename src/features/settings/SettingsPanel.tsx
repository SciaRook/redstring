import { useState } from "react"
import { open } from "@tauri-apps/plugin-dialog"
import { useApp } from "../../store/app"
import { Settings } from "../../lib/api"
import { FolderOpen } from "lucide-react"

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
    <div className="panel" style={{ maxWidth: 680 }}>
      <h2>Settings</h2>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className={`pill ${env?.vaultExists ? "ok" : "warn"}`}>
          vault {env?.vaultExists ? "found" : "missing"}
        </span>
        <span className={`pill ${env?.pandoc ? "ok": "warn"}`}>pandoc {env?.pandoc ? "found" : "missing"}</span>
      </div>
      <Row label="Vault root" value={draft.vaultRoot} onChange={(v) => up({ vaultRoot: v })} pick={() => pickDir("vaultRoot")} />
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
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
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
    </div>
  )
}