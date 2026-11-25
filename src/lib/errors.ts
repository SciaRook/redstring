import type { AppError } from "./api"

// Command failures rejects with an AppError
// Tauri's failures reject with a plain string
function isAppError(error: unknown): error is AppError {
  return (
    typeof error === "object" &&
    error !== null &&
    "kind" in error &&
    typeof error.kind === "string" &&
    "message" in error &&
    typeof error.message === "string"
  )
}

export function errorMessage(error: unknown): string {
  if (isAppError(error)) return error.message
  if (typeof error === "string") return error
  if (error instanceof Error) return error.message
  return String(error)
}
