import { describe, it, expect } from "vitest"
import { hostTable, hostDetails, nodeDetails, findingsTable, findingsDetail, severitySummary, numberFigures, coverFrontMatter, frontMatter, credsAppendix } from "./assemble"
import type { CanvasNode } from "../canvas/nodeData"
import { Finding, Credential } from "../intel/types"

const nodes: CanvasNode[] = [
  {
    id: "1",
    position: { x: 0, y: 0 },
    data: { label: "WEB01", type: "windows", ip: "10.0.0.5", os: "windows", status: "root", ports: [{ port: "80", service: "http" }, { port: "445", service: "smb" }] },
  },
  { id: "2", position: { x: 0, y: 0 }, data: { label: "Kali", type: "attacker", status: "unscanned", ip: "10.0.0.1" } },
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

  it("keeps a pipe in a finding title inside its cell", () => {
    const f: Finding[] = [{ id: "a", title: "cmd | injection", severity: "high", status: "open", description: "" }]
    expect(findingsTable(f, nodes)).toContain("| cmd \\| injection | high |")
  })

  it("host details list values, nested lists and raised flags under each node", () => {
    const account: CanvasNode = {
      id: "u",
      position: { x: 0, y: 0 },
      data: { label: "svc_sql", type: "user", status: "unscanned", fields: { sid: "S-1-5-21-1104", groups: ["SQL Admins"], asrepRoastable: true } },
    }
    const md = hostDetails(nodeDetails([...nodes, account], false), (key) => key)
    expect(md).toBe(
      [
        "### canvas.categories.identity",
        "",
        "#### svc_sql (canvas.nodeTypes.user)",
        "",
        "- **canvas.fields.user.sid.label:** S-1-5-21-1104",
        "- **canvas.fields.user.groups.label:**",
        "  - SQL Admins",
        "- canvas.fields.user.asrepRoastable.label",
      ].join("\n")
    )
  })

  it("host details group by category in a stable order, not input order", () => {
    const account: CanvasNode = { id: "u", position: { x: 0, y: 0 }, data: { label: "svc", type: "user", status: "unscanned", fields: { sid: "S-1-5-21" } } }
    const router: CanvasNode = { id: "r", position: { x: 0, y: 0 }, data: { label: "RTR", type: "router", status: "unscanned", fields: { snmpCommunity: "public" } } }
    const md = hostDetails(nodeDetails([account, router], false), (key) => key)
    // infrastructure precedes identity in NODE_CATEGORIES, regardless of the order passed in
    expect(md.indexOf("canvas.categories.infrastructure")).toBeLessThan(md.indexOf("canvas.categories.identity"))
    expect(md).toContain("#### svc (canvas.nodeTypes.user)")
    expect(md).toContain("#### RTR (canvas.nodeTypes.router)")
  })

  it("host details redact secrets when asked", () => {
    const router: CanvasNode = {
      id: "r",
      position: { x: 0, y: 0 },
      data: { label: "RTR", type: "router", status: "unscanned", fields: { snmpCommunity: "private" } },
    }
    expect(hostDetails(nodeDetails([router], true), (key) => key)).not.toContain("private")
    expect(hostDetails(nodeDetails([router], false), (key) => key)).toContain("private")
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

  it("findings detail includes an Impact block when set", () => {
    const f: Finding[] = [{ id: "a", title: "SQLi", severity: "high", status: "open", description: "d", impact: "full database read" }]
    const md = findingsDetail(f, nodes)
    expect(md).toContain("**Impact**")
    expect(md).toContain("full database read")
  })

  it("severity summary counts by severity, highest first, skipping zeros", () => {
    const f: Finding[] = [
      { id: "a", title: "x", severity: "high", status: "open", description: "" },
      { id: "b", title: "y", severity: "high", status: "open", description: "" },
      { id: "c", title: "z", severity: "critical", status: "open", description: "" },
    ]
    expect(severitySummary(f)).toBe("1 critical · 2 high")
    expect(severitySummary([])).toBe("No findings recorded.")
  })

  it("cover front matter puts the cover on the title page before the contents", () => {
    const md = coverFrontMatter(
      { title: "Engagement X", subtitle: "External test", classification: "CONFIDENTIAL", author: "A. Tester", date: "14/11/2026", logo: "logo.png" },
      "C:/cases/x/images/logo.png",
    )
    expect(md).toContain('title: "Engagement X"')
    expect(md).toContain('subtitle: "External test"')
    expect(md).toContain('classification: "CONFIDENTIAL"')
    expect(md).toContain('titlepage-logo: "C:/cases/x/images/logo.png"')
    expect(md).toContain("titlepage: true")
    expect(md).toContain("toc: true")
  })

  it("plain front matter still renders a title page", () => {
    expect(frontMatter("T", "A", "D")).toContain('title: "T"')
    expect(frontMatter("T", "A", "D")).toContain("titlepage: true")
  })

  it("creds appendix redacts the secret when asked", () => {
    const creds: Credential[] = [{ id: "c", username: "admin", secret: "hunter2", type: "password", domain: "", source: "", worksOn: [], notes: "" }]
    expect(credsAppendix(creds, nodes, true)).toContain("[redacted]")
    expect(credsAppendix(creds, nodes, true)).not.toContain("hunter2")
    expect(credsAppendix(creds, nodes)).toContain("hunter2")
  })

  it("creds appendix names the hosts a credential works on and skips deleted ones", () => {
    const creds: Credential[] = [
      { id: "c", username: "admin", secret: "x", type: "password", domain: "", source: "", worksOn: ["1", "gone"], notes: "" },
    ]
    expect(credsAppendix(creds, nodes)).toContain("| 10.0.0.5 |")
    expect(credsAppendix(creds, nodes)).not.toContain("gone")
  })
})
