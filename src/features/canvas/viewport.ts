import { Viewport } from "@xyflow/react"

const key = (caseName: string) => `rs.viewport.${caseName}`

export function loadViewport(caseName: string): Viewport | null {
  try {
    const v = localStorage.getItem(key(caseName))
    if (v) return JSON.parse(v) as Viewport
  } catch {}
  return null
}

export function saveViewport(caseName: string, vp: Viewport): void {
  try {
    localStorage.setItem(key(caseName), JSON.stringify(vp))
  } catch {}
}
