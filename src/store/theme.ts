import { create } from "zustand"
import darkHljs from "highlight.js/styles/github-dark.css?inline"
import lightHljs from "highlight.js/styles/github.css?inline"

export type Theme = "dark" | "light" | "system"
export type Active = "dark" | "light"

const THEME_KEY = "rs.theme"

function stored(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY)
    if (v === "dark" || v === "light" || v === "system") return v
  } catch {}
  return "system"
}

function systemActive(): Active {
  try {
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
  } catch {
    return "dark"
  }
}

function resolve(t: Theme): Active {
  return t === "system" ? systemActive() : t
}

function paint(a: Active) {
  document.documentElement.dataset.theme = a
}

function paintHljs(a: Active) {
  let el = document.getElementById("hljs-theme") as HTMLStyleElement | null
  if (!el) {
    el = document.createElement("style")
    el.id = "hljs-theme"
    document.head.appendChild(el)
  }
  el.textContent = a === "light" ? lightHljs : darkHljs
}

interface ThemeStore {
  theme: Theme
  active: Active
  setTheme: (t: Theme) => void
}

export const useTheme = create<ThemeStore>((set) => ({
  theme: stored(),
  active: resolve(stored()),
  setTheme: (t) => {
    try { localStorage.setItem(THEME_KEY, t) } catch {}
    const a = resolve(t)
    paint(a)
    paintHljs(a)
    set({ theme: t, active: a })
  },
}))

export function initTheme() {
  const a = useTheme.getState().active
  paint(a)
  paintHljs(a)
  try {
    const mq = window.matchMedia("(prefers-color-scheme: light)")
    mq.addEventListener("change", () => {
      if (useTheme.getState().theme === "system") {
        const a = systemActive()
        paint(a)
        paintHljs(a)
        useTheme.setState({ active: a })
      }
    })
  } catch {}
}
