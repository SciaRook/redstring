import { describe, it, expect } from "vitest";
import { baseScore, cvssRating, parseVector, buildVector, DEFAULT_CVSS } from "./cvss";

const score = (v: string) => baseScore(parseVector(v))

describe("cvss v3.1 base score", () => {
  it("scores a fully critical network vector", () => {
    expect(score("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H")).toBe(9.8)
  })
  it("scores the reflected-xss example", () => {
    expect(score("CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N")).toBe(6.1)
  })
  it("scores a local privilege escalation", () => {
    expect(score("CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H")).toBe(7.8)
  })
  it("caps a scope-changed vector at 10", () => {
    expect(score("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H")).toBe(10)
  })
  it("scores no impact as zero", () => {
    expect(baseScore(DEFAULT_CVSS)).toBe(0)
  })
})

describe("cvss rating bands", () => {
  it("maps scores to qualitative ratings", () => {
    expect(cvssRating(0)).toBe("none")
    expect(cvssRating(3.9)).toBe("low")
    expect(cvssRating(6.9)).toBe("medium")
    expect(cvssRating(8.9)).toBe("high")
    expect(cvssRating(9.8)).toBe("critical")
  })
})

describe("vector round trip", () => {
  it("rebuilds the canonical string", () => {
    const v = "CVSS:3.1/AV:A/AC:H/PR:L/UI:R/S:C/C:L/I:H/A:N"
    expect(buildVector(parseVector(v))).toBe(v)
  })
})
