import { describe, it, expect } from "vitest";
import { NODE_TYPES, NODE_ICONS, TYPE_LABEL, defaultOs, nodeTypeDef, HostType } from "./types";

const TYPES: HostType[] = [
  "attacker", "windows", "linux", "dc", "web", "db",
  "firewall", "router", "generic", "group", "note", "command",
  "switch", "vpn", "proxy", "cloud", "wifi", "fileshare", "mail", "adcs", "user", "image",
  "container", "k8s", "esxi",
]

describe("node catalog", () => {
  it("has exactly one definition per host type", () => {
    expect(NODE_TYPES.map((d) => d.type).sort()).toEqual([...TYPES].sort())
  })

  it("uses only known icon keys", () => {
    for (const d of NODE_TYPES) expect(NODE_ICONS).toContain(d.icon)
  })

  it("renders every type through one of the node views", () => {
    for (const d of NODE_TYPES) expect(["host", "group", "note", "command", "image"]).toContain(d.view)
  })

  it("derives the legacy labels", () => {
    expect(TYPE_LABEL.dc).toBe("Domain Controller")
    expect(TYPE_LABEL.generic).toBe("Host")
    expect(TYPE_LABEL.group).toBe("Subnet")
  })

  it("derives the legacy default OS", () => {
    expect(defaultOs("windows")).toBe("windows")
    expect(defaultOs("dc")).toBe("windows")
    expect(defaultOs("attacker")).toBe("linux")
    expect(defaultOs("linux")).toBe("linux")
    expect(defaultOs("web")).toBe("")
    expect(defaultOs("note")).toBe("")
  })

  it("falls back to the generic host for an unknown type", () => {
    expect(nodeTypeDef("nope" as HostType).type).toBe("generic")
  })
})
