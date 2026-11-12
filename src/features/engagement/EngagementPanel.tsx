import { useEffect, useState } from "react"
import { useApp } from "../../store/app"
import { Engagement } from "../../lib/api"
import { getMethodology } from "../../lib/methodologies"

const EMPTY: Engagement = {
  client: "",
  scope: "",
  rulesOfEngagement: "",
  start: "",
  end: "",
  profileId: "",
}

export default function EngagementPanel() {
  const { current, saveMeta } = useApp()
  const [draft, setDraft] = useState<Engagement>(EMPTY)
  const [savedMsg, setSavedMsg] = useState(false)

  useEffect(() => {
    setDraft(current?.meta.engagement ?? EMPTY)
  }, [current?.meta.name])

  if (!current) return <div className="panel">Open a case.</div>

  const up = (patch: Partial<Engagement>) => setDraft({ ...draft, ...patch })
  const profileLabel = getMethodology(current.meta.kind).id === "oscp" ? "OSCP exam ID" : "Profile / engagement ID"

  const save = async () => {
    await saveMeta({ ...current.meta, engagement: draft })
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 1500)
  }

  return (
    <div className="panel scroll" style={{ flex: 1, maxWidth: "48.571rem" }}>
      <h2>Engagement</h2>
      <div className="hint" style={{ marginBottom: "0.875rem" }}>
        Scope, rules of engagement and client details for this case.
      </div>
      <div className="row">
        <div className="field" style={{ flex: 1 }}>
          <label>Client</label>
          <input value={draft.client} onChange={(e) => up({ client: e.target.value })} />
        </div>
        <div className="field" style={{ flex: 1 }}>
          <label>{profileLabel}</label>
          <input value={draft.profileId} onChange={(e) => up({ profileId: e.target.value })} />
        </div>
      </div>
      <div className="row">
        <div className="field" style={{ flex: 1 }}>
          <label>Start date</label>
          <input type="date" value={draft.start} onChange={(e) => up({ start: e.target.value })} />
        </div>
        <div className="field" style={{ flex: 1 }}>
          <label>End date</label>
          <input type="date" value={draft.end} onChange={(e) => up({ end: e.target.value })} />
        </div>
      </div>
      <div className="field">
        <label>Scope and target groups</label>
        <textarea
          rows={4}
          className="mono"
          value={draft.scope}
          onChange={(e) => up({ scope: e.target.value })}
          placeholder={"10.10.10.0/24\napp.example.com"}
        />
      </div>
      <div className="field">
        <label>Rules of engagement</label>
        <textarea rows={4} value={draft.rulesOfEngagement} onChange={(e) => up({ rulesOfEngagement: e.target.value })} />
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: "0.857rem" }}>
        {savedMsg && <span className="pill ok" style={{ flex: "none" }}>saved</span>}
        <button className="primary" style={{ flex: "none" }} onClick={save}>
          Save engagement
        </button>
      </div>
    </div>
  )
}
