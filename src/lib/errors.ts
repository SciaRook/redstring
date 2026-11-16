// A rejected Tauri command rejects with an AppError serialized as
// { kind, message }. Pull a readable message from that, from a plain
// string, or from an Error, for display.
export function errorMessage(e: unknown): string {
  if (typeof e === "string") return e
  if (e instanceof Error) return e.message
  if (e && typeof e === "object") {
    const message = (e as { message?: unknown }).message
    if (typeof message === "string") return message
    const kind = (e as { kind?: unknown }).kind
    if (typeof kind === "string") return kind
  }
  return String(e)
}
