import { describe, it, expect } from "vitest"
import { hostTable, findingsTable, findingsDetail, numberFigures } from "./assemble"
import { HostNode } from "../canvas/types"
import { Finding } from "../intel/types"

const nodes: HostNode[] = [
  {
    id: "1",
    position: { x: 0, y: 0 },
    data: { label: "WEB01", type: "windows", ip: "10.0.0.5", os: "windows", status: "root", ports: [{ port: "80", service: "http" }, { port: "445", service: "smb" }] },
  },
  { id: "2", position: { x: 0, y: 0 }, data: { label: "Kali", type: "attacker", ip: "10.0.0.1" } },
]

describe("report assemble", () => {
  it("host table excludes attacker and lists ports", () => {
    const t = hostTable(nodes)
    expect(t).toContain("| WEB01 | 10.0.0.5 | windows | root | 80, 445 |")
    expect(t).not.toContain("Kali")
  })

  it("findings table sorts by severity", () => {
    const f: Finding[] = [
      { id: "a", title: "Low one", severity: "low", host: "x", status: "open", description: "" },
      { id: "b", title: "Crit one", severity: "critical", host: "y", status: "open", description: "" },
    ]
    const rows = findingsTable(f, nodes).split("\n")
    expect(rows[2]).toContain("Crit one")
    expect(rows[3]).toContain("Low one")
  })

  it("numbers figures sequentially and is idempotent", () => {
    const md = "![scan](a.png)\n\ntext\n\n![shell](b.png)"
    const once = numberFigures(md)
    expect(once).toContain("![Figure 1: scan](a.png)")
    expect(once).toContain("![Figure 2: shell](b.png)")
    expect(numberFigures(once)).toBe(once)
  })

  it("findings detail embed evidence with captions", () => {
    const f: Finding[] = [
      {
        id: "a",
        title: "RCE",
        severity: "high",
        status: "open",
        description: "d",
        evidence: [{ id: "e1", image: "shot.png", caption: "root shell" }],
      },
    ]
    const md = findingsDetail(f, nodes)
    expect(md).toContain("![[shot.png]]")
    expect(md).toContain("*root shell*")
  })

  it("findings detail without evidence emits no evidence block", () => {
    const f: Finding[] = [{ id: "a", title: "X", severity: "low", status: "open", description: "" }]
    expect(findingsDetail(f, nodes)).not.toContain("**Evidence**")
  })
})
