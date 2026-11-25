import { describe, it, expect } from "vitest"
import { newCredential, primaryCredential, splitNtlm } from "./types"

describe("splitNtlm", () => {
  it("splits an LM:NT hash into both parts", () => {
    const r = splitNtlm("aad3b435b51404eeaad3b435b51404ee:8846f7eaee8fb117ad06bdd830b7586c")
    expect(r.lm).toBe("aad3b435b51404eeaad3b435b51404ee")
    expect(r.ntlm).toBe("8846f7eaee8fb117ad06bdd830b7586c")
  })

  it("treats a lone value as the NT hash", () => {
    expect(splitNtlm("8846f7eaee8fb117ad06bdd830b7586c")).toEqual({ ntlm: "8846f7eaee8fb117ad06bdd830b7586c" })
  })

  it("drops an empty LM half", () => {
    expect(splitNtlm(":8846f7ea")).toEqual({ ntlm: "8846f7ea" })
  })

  it("returns nothing for an empty secret", () => {
    expect(splitNtlm("   ")).toEqual({})
  })
})

describe("primaryCredential", () => {
  const admin = newCredential({ username: "admin", worksOn: ["web"] })
  const backup = newCredential({ username: "backup", worksOn: ["web"] })
  const elsewhere = newCredential({ username: "svc", worksOn: ["db"] })

  it("uses the chosen credential", () => {
    expect(primaryCredential("web", backup.id, [admin, backup])).toBe(backup)
  })

  it("falls back to the node's only credential", () => {
    expect(primaryCredential("web", undefined, [admin, elsewhere])).toBe(admin)
  })

  it("does not guess between several", () => {
    expect(primaryCredential("web", undefined, [admin, backup])).toBeUndefined()
  })

  it("ignores a choice that no longer works on the node", () => {
    expect(primaryCredential("web", elsewhere.id, [admin, backup, elsewhere])).toBeUndefined()
  })
})
