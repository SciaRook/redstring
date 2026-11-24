import { Fragment, useState } from "react"
import { useApp } from "../../store/app"
import { Settings } from "../../lib/api"
import { useTranslation } from "react-i18next"
import {
  Appearance,
  CanvasDefaults,
  DataPrivacy,
  Language,
  ListenerSection,
  PackManager,
  ReferenceManager,
  ReportingSection,
  StorageSection,
} from "./SettingsSections"

const CATEGORIES: { id: string; sections: string[] }[] = [
  { id: "engagement", sections: ["storage", "reporting", "listener"] },
  { id: "general", sections: ["appearance", "canvas", "language"] },
  { id: "content", sections: ["reference", "packs"] },
  { id: "data", sections: ["privacy"] },
]

const FORM_SECTIONS = ["storage", "reporting", "listener"]

export default function SettingsPanel() {
  const { t } = useTranslation()
  const { settings, saveSettings } = useApp()
  const [draft, setDraft] = useState<Settings | null>(settings)
  const [savedMsg, setSavedMsg] = useState(false)
  const [nav, setNav] = useState<{ cat: string; section?: string }>({ cat: "engagement" })

  if (!draft) return <div className="panel">{t("common.loading")}</div>
  const up = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch })

  const sectionLabel = (id: string) => t(`settings.${id}.title`)

  const renderSection = (id: string) => {
    switch (id) {
      case "storage": return <StorageSection draft={draft} up={up} />
      case "reporting": return <ReportingSection draft={draft} up={up} />
      case "listener": return <ListenerSection draft={draft} up={up} />
      case "appearance": return <Appearance />
      case "canvas": return <CanvasDefaults />
      case "language": return <Language />
      case "reference": return <ReferenceManager />
      case "packs": return <PackManager />
      case "privacy": return <DataPrivacy />
      default: return null
    }
  }

  const activeCat = CATEGORIES.find((c) => c.id === nav.cat) ?? CATEGORIES[0]
  const shown = nav.section ? [nav.section] : activeCat?.sections ?? []
  const showSave = shown.some((s) => FORM_SECTIONS.includes(s))

  const save = async () => {
    await saveSettings(draft)
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 1500)
  }

  return (
    <div className="panel settings-layout u-flex-1">
      <nav className="settings-nav">
        <h2>{t("settings.title")}</h2>
        {CATEGORIES.map((c) => (
          <div key={c.id}>
            <button
              className={`settings-nav-item ${nav.cat === c.id && !nav.section ? "active" : ""}`}
              onClick={() => setNav({ cat: c.id })}
            >
              {t(`settings.cat.${c.id}`)}
            </button>
            {nav.cat === c.id && c.sections.length > 1 && (
              <div className="settings-subnav">
                {c.sections.map((s) => (
                  <button
                    key={s}
                    className={`settings-nav-sub ${nav.section === s ? "active" : ""}`}
                    onClick={() => setNav({ cat: c.id, section: s })}
                  >
                    {sectionLabel(s)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>

      <div className="settings-content">
        <div className="settings">
          {shown.map((s) => (
            <Fragment key={s}>{renderSection(s)}</Fragment>
          ))}
          {showSave && (
            <div className="settings-save">
              {savedMsg && <span className="pill ok u-flex-none">{t("settings.saved")}</span>}
              <button className="primary u-flex-none" onClick={save}>
                {t("settings.save")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
