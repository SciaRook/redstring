import { describe, it, expect } from "vitest";
import { EDGE_PATH_TYPE, resolveRouting, type EdgeData } from "./edges";
import { dotsForSide, sideContiguous, nextDirection } from "./dots";

describe("edge routing", () => {
  it("maps each routing to a react-flow path type", () => {
    expect(EDGE_PATH_TYPE.curved).toBe("default")
    expect(EDGE_PATH_TYPE.straight).toBe("straight")
    expect(EDGE_PATH_TYPE.bent).toBe("step")
    expect(EDGE_PATH_TYPE.microchip).toBe("microchip")
  })

  it("resolves routing by the cascade", () => {
    const net: EdgeData = { kind: "network" }
    expect(resolveRouting({ kind: "network", routing: "bent" }, "curved", { network: "straight" })).toBe("bent")
    expect(resolveRouting(net, "curved", { network: "straight" })).toBe("straight")
    expect(resolveRouting(net, "microchip", {})).toBe("microchip")
    expect(resolveRouting({}, "curved", {})).toBe("curved")
  })

  it("grows dots on a side: used ones plus one trailing empty", () => {
    expect(dotsForSide([], "l")).toEqual(["l0"])
    expect(dotsForSide(["l0", "r0"], "l")).toEqual(["l0", "l1"])
    expect(dotsForSide(["r0", "r1"], "r")).toEqual(["r0", "r1", "r2"])
    expect(dotsForSide(["l0", "r0"], "r")).toEqual(["r0", "r1"])
  })

  it("flags a gap in a side's dots", () => {
    const e = (source: string, sourceHandle: string, target: string, targetHandle: string) => ({ source, sourceHandle, target, targetHandle })
    expect(sideContiguous([e("a", "r0", "b", "l0")], "b", "l")).toBe(true)
    expect(sideContiguous([e("a", "r0", "b", "l1")], "b", "l")).toBe(false)
    expect(sideContiguous([e("a", "r0", "b", "l0"), e("a", "r1", "b", "l1")], "b", "l")).toBe(true)
    expect(sideContiguous([], "b", "l")).toBe(true)
  })

  it("cycles a dot direction none, out, in, none", () => {
    expect(nextDirection(undefined)).toBe("out")
    expect(nextDirection("out")).toBe("in")
    expect(nextDirection("in")).toBe(undefined)
  })
})
