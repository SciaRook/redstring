import { create } from "zustand"

export type Theme = "dark" | "light" | "system"
export type Active = "dark" | "light"

function stored(): Theme {
  try {
    const v = localStorage.getItem("rs.theme")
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

interface ThemeStore {
  theme: Theme
  active: Active
  setTheme: (t: Theme) => void
}

export const useTheme = create<ThemeStore>((set) => ({
  theme: stored(),
  active: resolve(stored()),
  setTheme: (t) => {
    try { localStorage.setItem("rs.theme", t) } catch {}
    const a = resolve(t)
    paint(a)
    set({ theme: t, active: a })
  },
}))

export function initTheme() {
  paint(useTheme.getState().active)
  try {
    const mq = window.matchMedia("(prefers-color-scheme: light)")
    mq.addEventListener("change", () => {
      if (useTheme.getState().theme === "system") {
        const a = systemActive()
        paint(a)
        useTheme.setState({ active: a })
      }
    })
  } catch {}
}
