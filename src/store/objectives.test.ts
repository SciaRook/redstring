import { describe, it, expect } from "vitest"
import { objectivesMarkdown, statusLabel } from "./objectives"
import type { Objective } from "../lib/api"

const obj = (over: Partial<Objective> = {}): Objective => ({
  id: "o1",
  title: "Domain Admin",
  status: "achieved",
  primary: true,
  notes: "Kerberoast → DA",
  ...over,
})

describe("objectivesMarkdown", () => {
  it("renders a placeholder when empty", () => {
    expect(objectivesMarkdown([])).toContain("No objectives")
  })

  it("summarises achieved and primary counts", () => {
    const md = objectivesMarkdown([obj(), obj({ id: "o2", title: "Finance share", status: "not-achieved", primary: false })])
    expect(md).toContain("1 of 2 objectives achieved (1 of 1 primary).")
    expect(md).toContain("| Objective | Priority | Status | Outcome notes |")
    expect(md).toContain("| Domain Admin | Primary | Achieved | Kerberoast → DA |")
  })
})

describe("statusLabel", () => {
  it("humanises a status id", () => {
    expect(statusLabel("not-achieved")).toBe("Not achieved")
  })
})
