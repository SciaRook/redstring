import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import en from "../locales/en/translation.json"

export const LOCALES: { id: string; label: string }[] = [
  { id: "en", label: "English" },
]

function stored(): string {
  try {
    const v = localStorage.getItem("rs.locale")
    if (v) return v
  } catch {}
  return "en"
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: stored(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
})

export function setLocale(id: string) {
  try { localStorage.setItem("rs.locale", id) } catch {}
  void i18n.changeLanguage(id)
}

export default i18n
