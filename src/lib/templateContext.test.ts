import { describe, it, expect } from "vitest"
import { evalWhen, render } from "./template"
import { contextFrom, nodeToVars } from "./templateContext"
import type { MachineData } from "../features/canvas/nodeData"

const dc: MachineData = {
  label: "DC01",
  type: "dc",
  status: "unscanned",
  role: "dc",
  ip: "10.0.0.10",
  hostname: "",
  fields: { netbios: "CORP", ldapSigningOff: true },
}

const user: MachineData = {
  label: "svc_sql",
  type: "user",
  status: "unscanned",
  role: "target",
  fields: { groups: ["Domain Users", "", "SQL Admins"], spns: [""] },
}

describe("nodeToVars", () => {
  it("puts the type's details beside the core values", () => {
    expect(nodeToVars(dc)).toEqual({ ip: "10.0.0.10", netbios: "CORP", ldapSigningOff: "true" })
  })

  it("joins a list with commas and leaves empty values out", () => {
    expect(nodeToVars(user)).toEqual({ groups: "Domain Users,SQL Admins" })
  })
})

describe("type details as command tokens", () => {
  const context = contextFrom(
    [
      { id: "dc", position: { x: 0, y: 0 }, data: dc },
      { id: "user", position: { x: 0, y: 0 }, data: user },
    ],
    {},
    {},
    {}
  )

  it("resolves a detail by role", () => {
    const rendered = render("nxc ldap {{dc.ip}} -d {{dc.netbios}} --groups {{target.groups}}", context)
    expect(rendered.text).toBe("nxc ldap 10.0.0.10 -d CORP --groups Domain Users,SQL Admins")
    expect(rendered.missing).toEqual([])
  })

  it("reports a detail nobody filled in as missing", () => {
    expect(render("{{dc.forest}}", context).missing).toEqual(["dc.forest"])
  })

  it("lets a raised flag drive a rule's condition", () => {
    expect(evalWhen("dc.ldapSigningOff", context)).toBe(true)
    expect(evalWhen("target.asrepRoastable", context)).toBe(false)
  })
})
