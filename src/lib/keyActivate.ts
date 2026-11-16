import type { KeyboardEvent as ReactKeyboardEvent } from "react"

export const keyActivate = (fn: () => void) => (e: ReactKeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault()
    fn()
  }
}
