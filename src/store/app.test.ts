import { describe, it, expect } from "vitest"
import { resolveImage, resolveNote } from "./app"
import type { NameIndex } from "../lib/api"

const idx: NameIndex = {
  files: { "pasted image 20261008171355.png": "attachments/Pasted image 20261008171355.png" },
  notes: { "17. windows privilege escalation": "OffSec Pen-200/17. Windows Privilege Escalation.md" },
}
const vault = "C:/Users/me/Vault"
const dataDir = "C:/Users/me/AppData/RedString"

describe("resolveImage", () => {
  it("resolves a vault-indexed attachment against the vault root, not the storage base", () => {
    expect(resolveImage(idx, "case-a", dataDir, vault, "Pasted image 20261008171355.png")).toBe(
      "C:/Users/me/Vault/attachments/Pasted image 20261008171355.png",
    )
  })

  it("strips an Obsidian |size suffix before looking the attachment up", () => {
    expect(resolveImage(idx, "case-a", dataDir, vault, "Pasted image 20261008171355.png|300")).toBe(
      "C:/Users/me/Vault/attachments/Pasted image 20261008171355.png",
    )
  })

  it("falls back to the case images dir under the storage base when not indexed", () => {
    expect(resolveImage(idx, "case-a", dataDir, vault, "shot.png")).toBe(
      "C:/Users/me/AppData/RedString/case-a/images/shot.png",
    )
  })

  it("uses the storage-base fallback when there is no vault", () => {
    expect(resolveImage({ files: {}, notes: {} }, "case-a", dataDir, "", "shot.png")).toBe(
      "C:/Users/me/AppData/RedString/case-a/images/shot.png",
    )
  })
})

describe("resolveNote", () => {
  it("resolves by name, stripping a #heading/|alias and .md", () => {
    const path = "OffSec Pen-200/17. Windows Privilege Escalation.md"
    expect(resolveNote(idx, "17. Windows Privilege Escalation")).toBe(path)
    expect(resolveNote(idx, "17. Windows Privilege Escalation#Token Impersonation")).toBe(path)
  })

  it("returns null for an unknown note", () => {
    expect(resolveNote(idx, "nonexistent")).toBe(null)
  })

  it("falls back to the current case's notes (by full name or filename stem) when the vault index misses", () => {
    const caseNotes = [
      { name: "test", path: "Querier/notes/test.md" },
      { name: "notes/scratch", path: "Querier/notes/scratch.md" },
    ]
    expect(resolveNote(idx, "test", caseNotes)).toBe("Querier/notes/test.md")
    expect(resolveNote(idx, "scratch", caseNotes)).toBe("Querier/notes/scratch.md")
    expect(resolveNote(idx, "nope", caseNotes)).toBe(null)
  })
})
