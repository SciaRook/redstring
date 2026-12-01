import { describe, it, expect } from "vitest"
import { isExternalHref } from "./externalLinks"

describe("isExternalHref", () => {
  it("treats web, mail and tel schemes as external", () => {
    expect(isExternalHref("https://example.com")).toBe(true)
    expect(isExternalHref("http://example.com/path?q=1")).toBe(true)
    expect(isExternalHref("mailto:a@b.com")).toBe(true)
    expect(isExternalHref("tel:+3215")).toBe(true)
  })

  it("leaves fragments, relative paths and empty/null alone", () => {
    expect(isExternalHref("#wikilink")).toBe(false)
    expect(isExternalHref("#section")).toBe(false)
    expect(isExternalHref("/relative/path")).toBe(false)
    expect(isExternalHref("example.com")).toBe(false)
    expect(isExternalHref("")).toBe(false)
    expect(isExternalHref(null)).toBe(false)
  })
})
