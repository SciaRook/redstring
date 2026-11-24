import { describe, it, expect } from "vitest"
import { METHODOLOGIES, surfaceFor } from "./methodologies"
import { RAIL_KINDS } from "./viewKinds"

describe("methodology surfaces", () => {
  it("every methodology has a non-empty surface of valid rail views, incl. a dashboard", () => {
    for (const m of METHODOLOGIES) {
      const surface = surfaceFor(m.id)
      expect(surface.length).toBeGreaterThan(0)
      expect(surface).toContain("dashboard")
      for (const k of surface) expect(RAIL_KINDS).toContain(k)
    }
  })

  it("maps the legacy exam alias onto the oscp surface", () => {
    expect(surfaceFor("exam")).toEqual(surfaceFor("oscp"))
  })

  it("opens each methodology on a first view that is part of its surface", () => {
    for (const m of METHODOLOGIES) {
      expect(surfaceFor(m.id)).toContain(m.firstView)
    }
  })
})
