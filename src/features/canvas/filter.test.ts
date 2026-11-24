import { describe, it, expect } from "vitest"
import { nodeMatches } from "./filter"
import { HostData, HostNode } from "./types"

const node = (data: HostData): HostNode => ({ id: "n", position: { x: 0, y: 0 }, data })

describe("nodeMatches", () => {
  const web = node({ label: "web01", type: "generic", ip: "10.0.0.5", hostname: "web01.corp" })

  it("matches on label, ip or hostname, case-insensitively", () => {
    expect(nodeMatches(web, "WEB")).toBe(true)
    expect(nodeMatches(web, "10.0.0")).toBe(true)
    expect(nodeMatches(web, "corp")).toBe(true)
  })

  it("does not match unrelated text", () => {
    expect(nodeMatches(web, "dc01")).toBe(false)
  })

  it("an empty query matches everything", () => {
    expect(nodeMatches(node({ label: "", type: "note" }), "  ")).toBe(true)
  })
})
