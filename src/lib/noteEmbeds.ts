import type { NameIndex, NoteEntry } from "./api"
import { resolveNote } from "../store/app"

const EMBED_RE = /!\[\[([^\]]+)\]\]/g
// How deep to follow ![[note]] embeds before stopping
const MAX_DEPTH = 4

export async function collectEmbeds(
  src: string,
  idx: NameIndex,
  caseNotes: readonly NoteEntry[] | undefined,
  readNote: (path: string) => Promise<string | null>,
  embeds: Map<string, string> = new Map(),
  seen: Set<string> = new Set(),
  depth = 0,
): Promise<Map<string, string>> {
  if (depth >= MAX_DEPTH) return embeds
  for (const m of src.matchAll(EMBED_RE)) {
    const name = (m[1]?.split("|")[0] ?? "").trim()
    const path = resolveNote(idx, name, caseNotes)
    if (!path || seen.has(path)) continue
    seen.add(path)
    const content = await readNote(path)
    if (content == null) continue
    embeds.set(path, content)
    await collectEmbeds(content, idx, caseNotes, readNote, embeds, seen, depth + 1)
  }
  return embeds
}
