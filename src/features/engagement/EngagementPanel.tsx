import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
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
  const { t } = useTranslation()
  const { current, saveMeta } = useApp()
  const [draft, setDraft] = useState<Engagement>(EMPTY)
  const [savedMsg, setSavedMsg] = useState(false)

  useEffect(() => {
    setDraft(current?.meta.engagement ?? EMPTY)
  }, [current?.meta.name])

  if (!current) return <div className="panel">{t("engagement.openCase")}</div>

  const up = (patch: Partial<Engagement>) => setDraft({ ...draft, ...patch })
  const profileLabel = getMethodology(current.meta.kind).id === "oscp" ? t("engagement.oscpId") : t("engagement.profileId")

  const save = async () => {
    await saveMeta({ ...current.meta, engagement: draft })
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 1500)
  }

  return (
    <div className="panel scroll form-narrow" style={{ flex: 1 }}>
      <h2>{t("engagement.title")}</h2>
      <div className="hint form-intro">{t("engagement.intro")}</div>
      <div className="row">
        <div className="field">
          <label>{t("engagement.client")}</label>
          <input value={draft.client} onChange={(e) => up({ client: e.target.value })} />
        </div>
        <div className="field">
          <label>{profileLabel}</label>
          <input value={draft.profileId} onChange={(e) => up({ profileId: e.target.value })} />
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label>{t("engagement.start")}</label>
          <input type="date" value={draft.start} onChange={(e) => up({ start: e.target.value })} />
        </div>
        <div className="field">
          <label>{t("engagement.end")}</label>
          <input type="date" value={draft.end} onChange={(e) => up({ end: e.target.value })} />
        </div>
      </div>
      <div className="field">
        <label>{t("engagement.scope")}</label>
        <textarea
          rows={4}
          className="mono"
          value={draft.scope}
          onChange={(e) => up({ scope: e.target.value })}
          placeholder={"10.10.10.0/24\napp.example.com"}
        />
      </div>
      <div className="field">
        <label>{t("engagement.roe")}</label>
        <textarea rows={4} value={draft.rulesOfEngagement} onChange={(e) => up({ rulesOfEngagement: e.target.value })} />
      </div>
      <div className="form-actions">
        {savedMsg && <span className="pill ok">{t("engagement.saved")}</span>}
        <button className="primary" onClick={save}>
          {t("engagement.save")}
        </button>
      </div>
    </div>
  )
}
