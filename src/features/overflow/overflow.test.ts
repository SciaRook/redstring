import { describe, it, expect } from "vitest"
import { patternCreate, patternOffset, parseBadChars, goodBytes, MAX_PATTERN } from "./overflow"

describe("patternCreate", () => {
  it("is the msf cyclic pattern", () => {
    expect(patternCreate(12)).toBe("Aa0Aa1Aa2Aa3")
  })
  it("truncates to the requested length and caps at the max", () => {
    expect(patternCreate(5)).toBe("Aa0Aa")
    expect(patternCreate(MAX_PATTERN).length).toBe(MAX_PATTERN)
  })
})

describe("patternOffset", () => {
  it("reads a little-endian EIP value", () => {
    // bytes "Aa0A" sit at offset 0; in EIP they read 0x41306141
    expect(patternOffset("0x41306141")).toBe(0)
  })
  it("finds a literal substring", () => {
    expect(patternOffset("Aa1A")).toBe(3)
  })
  it("returns -1 when absent", () => {
    expect(patternOffset("zzzz")).toBe(-1)
  })
})

describe("parseBadChars", () => {
  it("reads spaced, \\x and 0x forms", () => {
    expect(parseBadChars("00 0a 0d")).toEqual([0, 10, 13])
    expect(parseBadChars("\\x00\\x0a")).toEqual([0, 10])
    expect(parseBadChars("0x00, 0x0d")).toEqual([0, 13])
  })
})

describe("goodBytes", () => {
  it("drops excluded bytes from 0x00-0xff", () => {
    const g = goodBytes([0, 10, 13])
    expect(g.length).toBe(253)
    expect(g.includes(0)).toBe(false)
    expect(g[0]).toBe(1)
  })
})
