import { describe, it, expect } from "vitest"
import { getReportPack } from "./packs"
import { METHODOLOGIES } from "../../lib/methodologies"

const ctx = { author: "A. Tester", id: "CASE", date: "14/11/2026" }

describe("report packs", () => {
  it("every offensive kind resolves to a titled pack with sections", () => {
    for (const kind of ["oscp", "htb", "lab", "network", "webapp"]) {
      const pack = getReportPack(kind)
      expect(pack.title(ctx)).toContain("CASE")
      expect(pack.lead(ctx).length).toBeGreaterThan(0)
      expect(pack.tail(ctx).length).toBeGreaterThan(0)
    }
  })

  it("the offensive kinds no longer share the generic title", () => {
    const generic = getReportPack("generic").title(ctx)
    for (const kind of ["htb", "lab", "network", "webapp"]) {
      expect(getReportPack(kind).title(ctx)).not.toBe(generic)
    }
  })

  it("the oscp pack is unchanged", () => {
    expect(getReportPack("oscp").title(ctx)).toBe("CASE Exam Report")
    expect(getReportPack("oscp").filename(ctx)).toBe("OSCP-CASE-Exam-Report.pdf")
  })

  it("every methodology has its own pack", () => {
    const generic = getReportPack("generic").title(ctx)
    for (const m of METHODOLOGIES) {
      const title = getReportPack(m.id).title(ctx)
      expect(title).toContain("CASE")
      if (m.id !== "generic") expect(title).not.toBe(generic)
    }
  })
})
