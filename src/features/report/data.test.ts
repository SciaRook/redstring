import { describe, it, expect } from "vitest"
import { reportData, reportJson, findingsCsv, credsCsv } from "./data"
import type { CanvasNode } from "../canvas/nodeData"
import { Finding } from "../intel/types"
import { Credential } from "../intel/types"

const nodes: CanvasNode[] = [
  { id: "1", position: { x: 0, y: 0 }, data: { label: "WEB01", type: "windows", ip: "10.0.0.5", os: "windows", status: "root", ports: [{ port: "80", service: "http" }] } },
  { id: "2", position: { x: 0, y: 0 }, data: { label: "Kali", type: "attacker", status: "unscanned", ip: "10.0.0.1" } },
]

describe("report data export", () => {
  it("json excludes the attacker and keeps ports", () => {
    const data = reportData(nodes, [], [])
    expect(data.hosts).toHaveLength(1)
    expect(data.hosts[0]?.ports[0]?.port).toBe("80")
  })

  it("json lists each node's details by key, with secrets redacted on request", () => {
    const router: CanvasNode = {
      id: "3",
      position: { x: 0, y: 0 },
      data: { label: "RTR", type: "router", status: "unscanned", fields: { model: "IOS 15.2", snmpCommunity: "private" } },
    }
    const details = reportData([...nodes, router], [], [], true).details
    expect(details).toEqual([{ name: "RTR", type: "router", fields: { model: "IOS 15.2", snmpCommunity: "[redacted]" } }])
  })

  it("findings csv sorts by severity and has a header", () => {
    const f: Finding[] = [
      { id: "a", title: "Low one", severity: "low", status: "open", description: "" },
      { id: "b", title: "Crit one", severity: "critical", status: "open", description: "" },
    ]
    const rows = findingsCsv(f, nodes).split("\r\n")
    expect(rows[0]).toBe("title,severity,status,hosts,cwe,cve,cvss,description,remediation,references")
    expect(rows[1]).toContain("Crit one")
    expect(rows[2]).toContain("Low one")
  })

  it("csv escapes commas and quotes", () => {
    const creds: Credential[] = [
      { id: "c", username: 'a,b', secret: 'has "quote"', type: "password", domain: "", source: "", worksOn: [], notes: "" },
    ]
    const rows = credsCsv(creds, nodes).split("\r\n")
    expect(rows[1]).toContain('"a,b"')
    expect(rows[1]).toContain('"has ""quote"""')
  })

  it("redacts the secret in csv and json when asked", () => {
    const creds: Credential[] = [
      { id: "c", username: "admin", secret: "hunter2", type: "password", domain: "", source: "", worksOn: [], notes: "" },
    ]
    expect(credsCsv(creds, nodes, true)).toContain("[redacted]")
    expect(credsCsv(creds, nodes, true)).not.toContain("hunter2")
    expect(reportJson([], [], creds, true)).not.toContain("hunter2")
    expect(credsCsv(creds, nodes)).toContain("hunter2")
  })

  it("lists hosts by name rather than node id", () => {
    const creds: Credential[] = [
      { id: "c", username: "admin", secret: "", type: "password", domain: "", source: "", worksOn: ["1", "gone"], notes: "" },
    ]
    expect(reportData(nodes, [], creds).credentials[0]?.worksOn).toEqual(["10.0.0.5"])
    expect(credsCsv(creds, nodes).split("\r\n")[1]).toMatch(/,10\.0\.0\.5$/)
  })
})
