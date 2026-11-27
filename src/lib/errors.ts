import type { AppError } from "./api"

// The format tauri-specta gives every command that returns a Rust Result
export type CommandResult<T> = { status: "ok"; data: T } | { status: "error"; error: AppError }

// Bindings type every failure as AppError
// Tauri's own failures are typed as plain strings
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

// For a query or a multi-step flow whose caller catches and shows the failure
export function unwrap<T>(result: CommandResult<T>): T {
  if (result.status === "error") throw new Error(errorMessage(result.error))
  return result.data
}
