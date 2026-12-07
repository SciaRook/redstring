import { describe, it, expect } from "vitest"
import { collectEmbeds } from "./noteEmbeds"
import type { NameIndex } from "./api"

// resolveNote lowercases the name and looks it up in idx.notes
const idx: NameIndex = { files: {}, notes: { a: "A.md", b: "B.md", c: "C.md" } }

describe("collectEmbeds", () => {
  it("fetches an embedded note's content keyed by path", async () => {
    const m = await collectEmbeds("see ![[A]]", idx, undefined, async (p) => (p === "A.md" ? "hello from A" : null))
    expect(m.get("A.md")).toBe("hello from A")
  })

  it("follows nested embeds", async () => {
    const notes: Record<string, string> = { "A.md": "![[B]]", "B.md": "![[C]]", "C.md": "deep" }
    const m = await collectEmbeds("![[A]]", idx, undefined, async (p) => notes[p] ?? null)
    expect(m.get("A.md")).toBe("![[B]]")
    expect(m.get("B.md")).toBe("![[C]]")
    expect(m.get("C.md")).toBe("deep")
  })

  it("breaks a cycle instead of looping forever", async () => {
    const notes: Record<string, string> = { "A.md": "![[B]]", "B.md": "![[A]]" }
    const m = await collectEmbeds("![[A]]", idx, undefined, async (p) => notes[p] ?? null)
    expect(m.size).toBe(2)
    expect(m.get("A.md")).toBe("![[B]]")
    expect(m.get("B.md")).toBe("![[A]]")
  })
})
