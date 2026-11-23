import { describe, it, expect } from "vitest"
import { parseCreds, parsePotfile, correlatePotfile } from "./credParser"
import type { Credential } from "./types"

describe("parseCreds", () => {
  it("parses a secretsdump NTLM line into a hash credential", () => {
    const [c] = parseCreds("CORP\\svc:1104:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::")
    expect(c?.type).toBe("hash")
    expect(c?.username).toBe("svc")
    expect(c?.domain).toBe("CORP")
    expect(c?.secret).toBe("31d6cfe0d16ae931b73c59d7e0c089c0")
    expect(c?.hashFormat).toBe("ntlm")
  })

  it("parses a user:password line into a password credential", () => {
    const [c] = parseCreds("admin:Summer2024!")
    expect(c?.type).toBe("password")
    expect(c?.username).toBe("admin")
    expect(c?.secret).toBe("Summer2024!")
  })

  it("keeps a colon inside the password", () => {
    expect(parseCreds("admin:P@ss:word")[0]?.secret).toBe("P@ss:word")
  })

  it("skips potfile hash:plain lines (bare hash on the left)", () => {
    expect(parseCreds("31d6cfe0d16ae931b73c59d7e0c089c0:password123")).toHaveLength(0)
  })

  it("ignores blanks and comments", () => {
    expect(parseCreds("\n  \n# a note\n")).toHaveLength(0)
  })

  it("parses a potfile hash:plain line", () => {
    const [p] = parsePotfile("31d6cfe0d16ae931b73c59d7e0c089c0:Password1")
    expect(p?.hash).toBe("31d6cfe0d16ae931b73c59d7e0c089c0")
    expect(p?.plain).toBe("Password1")
  })

  it("correlates a potfile crack onto a captured hash", () => {
    const hash: Credential = {
      id: "c1", username: "svc", secret: "31d6cfe0d16ae931b73c59d7e0c089c0",
      type: "hash", domain: "CORP", source: "", worksOn: [], notes: "",
    }
    const [cracked] = correlatePotfile(parsePotfile("31d6cfe0d16ae931b73c59d7e0c089c0:Password1"), [hash])
    expect(cracked?.type).toBe("password")
    expect(cracked?.username).toBe("svc")
    expect(cracked?.secret).toBe("Password1")
    expect(cracked?.crackedFrom).toBe("c1")
  })

  it("yields nothing when no captured hash matches", () => {
    expect(correlatePotfile(parsePotfile("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:x"), [])).toHaveLength(0)
  })

  it("correlates a potfile against a hash parsed from the same text", () => {
    const text =
      "CORP\\svc:1104:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::\n" +
      "31d6cfe0d16ae931b73c59d7e0c089c0:Password1"
    const [cracked] = correlatePotfile(parsePotfile(text), parseCreds(text))
    expect(cracked?.type).toBe("password")
    expect(cracked?.username).toBe("svc")
    expect(cracked?.secret).toBe("Password1")
  })
})
