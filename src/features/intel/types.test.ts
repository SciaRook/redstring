import { describe, it, expect } from "vitest"
import { splitNtlm } from "./types"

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
