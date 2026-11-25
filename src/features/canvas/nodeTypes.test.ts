import { describe, it, expect } from "vitest"
import en from "../../locales/en/translation.json"
import {
  MACHINE_TYPES,
  NODE_CATEGORIES,
  NODE_TYPES,
  STRUCTURE_TYPES,
  isNodeType,
  machineTypeDef,
  nodeCategory,
  nodeView,
} from "./nodeTypes"
import { HOST_STATUSES, hostDisplayName, isHostNode, newNodeData, type CanvasNode, type MachineData } from "./nodeData"

const node = (data: CanvasNode["data"]): CanvasNode => ({ id: "n", position: { x: 0, y: 0 }, data })

describe("node type registry", () => {
  it("lists every type once, machines before structure items", () => {
    expect(new Set(NODE_TYPES).size).toBe(NODE_TYPES.length)
    expect(NODE_TYPES).toEqual([...MACHINE_TYPES, ...STRUCTURE_TYPES])
  })

  it("renders machines with the host view and structure items with their own", () => {
    expect(nodeView("dc")).toBe("host")
    expect(nodeView("note")).toBe("note")
    expect(nodeView("group")).toBe("group")
  })

  it("files structure items under structure and machines elsewhere", () => {
    for (const type of STRUCTURE_TYPES) expect(nodeCategory(type)).toBe("structure")
    for (const type of MACHINE_TYPES) expect(nodeCategory(type)).not.toBe("structure")
  })

  it("only accepts known type names from outside data", () => {
    expect(isNodeType("router")).toBe(true)
    expect(isNodeType("nope")).toBe(false)
  })

  it("gives every machine at least one inspector section", () => {
    for (const type of MACHINE_TYPES) expect(machineTypeDef(type).sections.length).toBeGreaterThan(0)
  })

  it("has a translated label for every type, category and status", () => {
    for (const type of NODE_TYPES) expect(en.canvas.nodeTypes[type]).toBeTruthy()
    for (const category of NODE_CATEGORIES) expect(en.canvas.categories[category]).toBeTruthy()
    for (const status of HOST_STATUSES) expect(en.canvas.status[status]).toBeTruthy()
  })
})

describe("node data", () => {
  it("starts machines unscanned with their default OS", () => {
    expect(newNodeData("dc", "DC")).toEqual({ type: "dc", label: "DC", status: "unscanned", os: "windows" })
  })

  it("gives structure items no host fields", () => {
    expect(newNodeData("note", "Note")).toEqual({ type: "note", label: "Note", text: "" })
    expect(newNodeData("group", "Subnet")).toEqual({ type: "group", label: "Subnet" })
  })

  it("counts targets as hosts but not the operator's box or structure items", () => {
    expect(isHostNode(node({ type: "windows", label: "w", status: "unscanned" }))).toBe(true)
    expect(isHostNode(node({ type: "user", label: "u", status: "unscanned" }))).toBe(true)
    expect(isHostNode(node({ type: "attacker", label: "a", status: "unscanned" }))).toBe(false)
    expect(isHostNode(node({ type: "note", label: "n", text: "" }))).toBe(false)
  })

  it("names a host by hostname, then IP, then label", () => {
    const base: MachineData = { type: "linux", label: "box", status: "unscanned" }
    expect(hostDisplayName({ ...base, hostname: "web01", ip: "10.0.0.5" })).toBe("web01")
    expect(hostDisplayName({ ...base, ip: "10.0.0.5" })).toBe("10.0.0.5")
    expect(hostDisplayName(base)).toBe("box")
  })
})
