import { describe, it, expect } from "vitest"
import { severityCounts } from "./risk"
import { Finding } from "../intel/types"

const f = (severity: Finding["severity"]): Finding => ({ id: severity, title: "", severity, status: "open", description: "" })

describe("severityCounts", () => {
  it("tallies each severity and zeroes the rest", () => {
    const counts = severityCounts([f("critical"), f("critical"), f("low")])
    expect(counts.critical).toBe(2)
    expect(counts.low).toBe(1)
    expect(counts.high).toBe(0)
    expect(counts.info).toBe(0)
  })

  it("is all zeroes for no findings", () => {
    expect(severityCounts([])).toEqual({ critical: 0, high: 0, medium: 0, low: 0, info: 0 })
  })
})
