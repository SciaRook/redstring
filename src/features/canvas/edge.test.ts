import { describe, it, expect } from "vitest";
import { EDGE_PATH_TYPE, resolveRouting, EdgeData } from "./types";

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
})
