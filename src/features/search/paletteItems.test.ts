import { describe, it, expect, vi } from "vitest"
import { buildPaletteItems, filterItems, PaletteDeps } from "./paletteItems"
import type { CanvasNode } from "../canvas/nodeData"
import type { Finding, Credential } from "../intel/types"

function machine(id: string, fields: { hostname?: string; ip?: string }): CanvasNode {
  return { id, position: { x: 0, y: 0 }, data: { label: id, type: "windows", status: "unscanned", ...fields } }
}

function deps(over: Partial<PaletteDeps>): PaletteDeps {
  return {
    t: (k) => k,
    cases: [],
    currentCase: null,
    nodes: [],
    findings: [],
    creds: [],
    openView: vi.fn(),
    openCase: vi.fn(),
    selectHost: vi.fn(),
    openIntel: vi.fn(),
    newCase: vi.fn(),
    openSettings: vi.fn(),
    ...over,
  }
}

describe("buildPaletteItems", () => {
  it("includes host nodes but not image nodes", () => {
    const nodes: CanvasNode[] = [
      machine("h1", { hostname: "dc01", ip: "10.0.0.1" }),
      { id: "img", position: { x: 0, y: 0 }, data: { label: "img", type: "image", image: "shot.png" } },
    ]
    const hosts = buildPaletteItems(deps({ nodes })).filter((i) => i.group === "hosts")
    expect(hosts).toHaveLength(1)
    expect(hosts[0]?.label).toBe("dc01")
    expect(hosts[0]?.sub).toBe("10.0.0.1")
  })

  it("skips the current case and lists the rest", () => {
    const cases = [
      { name: "A", kind: "htb" },
      { name: "B", kind: "oscp" },
    ] as PaletteDeps["cases"]
    const items = buildPaletteItems(deps({ cases, currentCase: "A" }))
    const names = items.filter((i) => i.group === "cases").map((i) => i.label)
    expect(names).toEqual(["B"])
  })

  it("maps findings and credentials", () => {
    const findings = [{ id: "f1", title: "SQLi", severity: "high", status: "open", description: "" }] as Finding[]
    const creds = [{ id: "c1", username: "admin", domain: "CORP", secret: "", type: "password", source: "", worksOn: [], notes: "" }] as unknown as Credential[]
    const items = buildPaletteItems(deps({ findings, creds }))
    expect(items.find((i) => i.group === "findings")?.label).toBe("SQLi")
    expect(items.find((i) => i.group === "creds")?.label).toBe("admin")
  })

  it("runs the view action for a Go to entry", () => {
    const openView = vi.fn()
    const items = buildPaletteItems(deps({ openView }))
    items.find((i) => i.group === "goto")?.run()
    expect(openView).toHaveBeenCalled()
  })
})

describe("filterItems", () => {
  const items = buildPaletteItems(deps({ nodes: [machine("h1", { hostname: "dc01", ip: "10.0.0.1" })] }))

  it("returns all when the query is blank", () => {
    expect(filterItems(items, "  ")).toHaveLength(items.length)
  })

  it("matches on label and sub, case-insensitively", () => {
    expect(filterItems(items, "DC01").some((i) => i.group === "hosts")).toBe(true)
    expect(filterItems(items, "10.0.0").some((i) => i.group === "hosts")).toBe(true)
    expect(filterItems(items, "nope-xyz")).toHaveLength(0)
  })

  it("finds an account by a detail that is not shown, like its SID", () => {
    const account: CanvasNode = {
      id: "u1",
      position: { x: 0, y: 0 },
      data: { label: "svc_sql", type: "user", status: "unscanned", fields: { sid: "S-1-5-21-1004336348-1104" } },
    }
    const found = filterItems(buildPaletteItems(deps({ nodes: [account] })), "1104")
    expect(found.map((i) => i.label)).toEqual(["svc_sql"])
  })
})
