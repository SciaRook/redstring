import { describe, it, expect } from "vitest"
import { Position } from "@xyflow/react"
import { insertWaypoint, moveWaypoint, removeWaypoint, waypointPath } from "./waypoints"

const src = { x: 0, y: 0 }
const tgt = { x: 100, y: 0 }

describe("waypoints", () => {
  it("drops the first pin as the only waypoint", () => {
    expect(insertWaypoint(src, tgt, [], { x: 50, y: 40 })).toEqual([{ x: 50, y: 40 }])
  })

  it("inserts a new pin into the leg it lands nearest to", () => {
    const existing = [{ x: 50, y: -50 }]
    expect(insertWaypoint(src, tgt, existing, { x: 10, y: -10 })).toEqual([
      { x: 10, y: -10 },
      { x: 50, y: -50 },
    ])
    expect(insertWaypoint(src, tgt, existing, { x: 90, y: -10 })).toEqual([
      { x: 50, y: -50 },
      { x: 90, y: -10 },
    ])
  })

  it("moves the pin at an index and leaves the rest", () => {
    expect(moveWaypoint([{ x: 1, y: 1 }, { x: 2, y: 2 }], 1, { x: 9, y: 9 })).toEqual([
      { x: 1, y: 1 },
      { x: 9, y: 9 },
    ])
  })

  it("removes the pin at an index", () => {
    expect(removeWaypoint([{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }], 1)).toEqual([
      { x: 1, y: 1 },
      { x: 3, y: 3 },
    ])
  })

  describe("waypointPath honors the routing style", () => {
    const a = { x: 0, y: 0 }
    const b = { x: 120, y: 80 }
    const pins = [{ x: 60, y: -40 }]
    const draw = (routing: "curved" | "straight" | "bent" | "microchip") =>
      waypointPath(a, Position.Right, b, Position.Left, pins, routing)
    const countL = (d: string) => (d.match(/L/g) ?? []).length

    it("curved uses cubic béziers", () => {
      expect(draw("curved")).toContain("C")
    })

    it("straight uses line segments only", () => {
      expect(draw("straight")).toContain("L")
      expect(draw("straight")).not.toContain("C")
    })

    it("bent and microchip are orthogonal, with microchip chamfering the corners", () => {
      expect(draw("bent")).not.toContain("C")
      expect(draw("microchip")).not.toContain("C")
      expect(countL(draw("microchip"))).toBeGreaterThan(countL(draw("bent")))
    })
  })
})
