import { describe, it, expect } from "vitest";
import { reparent } from "./layout";
import type { CanvasNode } from "./nodeData";

const group = (id: string, x: number, y: number, w: number, h: number): CanvasNode => ({
  id, position: { x, y }, data: { label: id, type: "group" }, measured: { width: w, height: h },
})
const host = (id: string, x: number, y: number, parentId?: string): CanvasNode => ({
  id, position: { x , y }, parentId, data: { label: id, type: "linux", status: "unscanned" }, measured: { width: 40, height: 20 },
})

describe("reparent", () => {
  it("parents a host whose center is inside a subnet, as a relative position", () => {
    const nodes = [group("g", 100, 100, 200, 200), host("h", 180, 180)]
    const out = reparent(nodes, "h")
    const h = out.find((n) => n.id === "h")!
    expect(h.parentId).toBe("g")
    expect(h.position).toEqual({ x: 80, y: 80 })
  })

  it("detaches a child dragged outside, restoring an absolute position", () => {
    const nodes = [group("g", 100, 100, 200, 200), host("h", 400, 400, "g")]
    const out = reparent(nodes, "h")
    const h = out.find((n) => n.id === "h")!
    expect(h.parentId).toBeUndefined()
    expect(h.position).toEqual({ x: 500, y: 500 })
  })

  it("leaves a host inside its current subnet untouched", () => {
    const nodes = [group("g", 100, 100, 200, 200), host("h", 50, 50, "g")]
    expect(reparent(nodes, "h")).toBe(nodes)
  })

  it("never parents a group", () => {
    const nodes = [group("outer", 0, 0, 400, 400), group("inner", 10, 10, 50, 50)]
    expect(reparent(nodes, "inner")).toBe(nodes)
  })
})
