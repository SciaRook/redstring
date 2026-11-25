import { describe, it, expect } from "vitest"
import { METHODOLOGIES, surfaceFor } from "./methodologies"
import { checklistFor } from "./checklists"

describe("methodology checklists", () => {
  it("gives every methodology whose surface has a checklist a non-empty one", () => {
    for (const m of METHODOLOGIES) {
      if (surfaceFor(m.id).includes("checklist")) {
        expect(checklistFor(m.id).flatMap((g) => g.items).length).toBeGreaterThan(0)
      }
    }
  })

  it("has globally unique item ids", () => {
    const ids = METHODOLOGIES.flatMap((m) => checklistFor(m.id).flatMap((g) => g.items.map((i) => i.id)))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("maps the exam alias onto the oscp checklist (none)", () => {
    expect(checklistFor("exam")).toEqual(checklistFor("oscp"))
  })
})
