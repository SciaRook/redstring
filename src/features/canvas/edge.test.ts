import { describe, it, expect } from "vitest";
import { EDGE_PATH_TYPE } from "./types";

describe("edge routing", () => {
  it("maps each routing to a react-flow path type", () => {
    expect(EDGE_PATH_TYPE.curved).toBe("default")
    expect(EDGE_PATH_TYPE.straight).toBe("straight")
    expect(EDGE_PATH_TYPE.bent).toBe("bent")
    expect(EDGE_PATH_TYPE.microchip).toBe("microchip")
  })
})
