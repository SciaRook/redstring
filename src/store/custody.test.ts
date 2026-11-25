import { describe, it, expect } from "vitest";
import { custodyMarkdown } from "./custody";
import type { CustodyItem } from "../lib/api";

const ev = (over: Partial<CustodyItem> = {}): CustodyItem => ({
  id: "e1",
  exhibit: "EX-001",
  description: "Dell Latitude 5420",
  source: "Desk, floor 3",
  acquiredAt: "2026-11-24T14:03",
  acquiredBy: "A. Examiner",
  hash: "sha256:abcd",
  storage: "Evidence locker B",
  notes: "sealed",
  ...over,
})

describe("custodyMarkdown", () => {
  it("renders a placeholder when empty", () => {
    expect(custodyMarkdown([])).toContain("No evidence")
  })

  it("renders the custody columns, the acquisition time and escapes pipes", () => {
    const md = custodyMarkdown([ev({ description: "disk | image" })])
    expect(md).toContain("| Exhibit | Description | Acquired from | Acquired (UTC) | By | Hash | Storage |")
    expect(md).toContain("EX-001")
    expect(md).toContain("2026-11-24 14:03")
    expect(md).toContain("disk \\| image")
    expect(md).toContain("sha256:abcd")
  })
})
