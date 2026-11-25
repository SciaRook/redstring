import { describe, it, expect } from "vitest"
import { timelineMarkdown, phaseLabel } from "./timeline"
import type { TimelineEvent } from "../lib/api"

const ev = (when: string, over: Partial<TimelineEvent> = {}): TimelineEvent => ({
  id: when,
  when,
  system: "DC01",
  event: "logon",
  source: "Security.evtx",
  phase: "lateral-movement",
  ...over,
})

describe("timelineMarkdown", () => {
  it("renders a placeholder when empty", () => {
    expect(timelineMarkdown([])).toContain("No timeline")
  })

  it("renders a sourced table and escapes pipes", () => {
    const md = timelineMarkdown([ev("2026-01-01T00:00:00Z", { event: "a | b" })])
    expect(md).toContain("| Time (UTC) | Phase | System | Event | Source |")
    expect(md).toContain("Lateral movement")
    expect(md).toContain("a \\| b")
    expect(md).toContain("Security.evtx")
  })
})

describe("phaseLabel", () => {
  it("humanises a phase id", () => {
    expect(phaseLabel("privilege-escalation")).toBe("Privilege escalation")
  })
})
