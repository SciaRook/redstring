import { describe, it, expect } from "vitest"
import { nodeMatches } from "./filter"
import type { CanvasNode, NodeData } from "./nodeData"

const node = (data: NodeData): CanvasNode => ({ id: "n", position: { x: 0, y: 0 }, data })

describe("nodeMatches", () => {
  const web = node({ label: "web01", type: "generic", status: "unscanned", ip: "10.0.0.5", hostname: "web01.corp" })

  it("matches on label, ip or hostname, case-insensitively", () => {
    expect(nodeMatches(web, "WEB")).toBe(true)
    expect(nodeMatches(web, "10.0.0")).toBe(true)
    expect(nodeMatches(web, "corp")).toBe(true)
  })

  it("matches the type's details but never a secret", () => {
    const router = node({
      label: "edge-rtr",
      type: "router",
      status: "unscanned",
      fields: { routes: ["10.10.0.0/16 via 10.0.1.254"], snmpCommunity: "s3cret-community" },
    })
    expect(nodeMatches(router, "10.10.0.0/16")).toBe(true)
    expect(nodeMatches(router, "s3cret")).toBe(false)
  })

  it("does not match across two values", () => {
    expect(nodeMatches(web, "web01 10.0")).toBe(false)
  })

  it("does not match unrelated text", () => {
    expect(nodeMatches(web, "dc01")).toBe(false)
  })

  it("an empty query matches everything", () => {
    expect(nodeMatches(node({ label: "", type: "note", text: "" }), "  ")).toBe(true)
  })
})
