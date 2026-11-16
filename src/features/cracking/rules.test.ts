import { describe, it, expect } from "vitest";
import { compileRule, expand, compileRuleFile, modeForFormat } from "./rules";

describe("compileRule", () => {
  it("prepends and appends literal characters, escaping a literal $", () => {
    expect(compileRule("!{{PASS}}$1234")).toBe("^! $$ $1 $2 $3 $4")
  })
  it("reverses the prefix so it lands in order", () => {
    expect(compileRule("ab{{PASS}}")).toBe("^b ^a")
  })
  it("appends in order", () => {
    expect(compileRule("{{PASS}}123")).toBe("$1 $2 $3")
  })
  it("is hashcat's no-op for a bare token", () => {
    expect(compileRule("{{PASS}}")).toBe(":")
  })
  it("returns null without the token", () => {
    expect(compileRule("nope")).toBeNull()
  })
})

describe("expand", () => {
  it("shows the candidate for a sample word", () => {
    expect(expand("!{{PASS}}$1234", "password")).toBe("!password$1234")
  })
})

describe("compileRuleFile", () => {
  it("compiles lines, skips blanks and tokenless lines, dedupes", () => {
    expect(compileRuleFile("{{PASS}}1\n\n{{PASS}}1\nnope\n{{PASS}}!")).toBe("$1\n$!")
  })
})

describe("modeForFormat", () => {
  it("maps a hash format to a hashcat mode", () => {
    expect(modeForFormat("ntlm")).toBe("1000")
    expect(modeForFormat("other")).toBeUndefined()
    expect(modeForFormat(undefined)).toBeUndefined()
  })
})
