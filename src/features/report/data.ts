import { Credential, Finding, SEVERITIES } from "../intel/types"
import { HostNode } from "../canvas/types"
import { assetNames, REDACTED } from "./assemble"
import { baseScore, parseVector } from "../../lib/cvss"

const REAL_HOST = (n: HostNode) =>
  !["note", "command", "group", "attacker"].includes(n.data.type) && (n.data.ip || n.data.hostname)

function sortedFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
}

export function reportData(nodes: HostNode[], findings: Finding[], creds: Credential[], redact = false) {
  return {
    hosts: nodes.filter(REAL_HOST).map((n) => ({
      label: n.data.hostname || n.data.label,
      ip: n.data.ip ?? "",
      os: n.data.os ?? "",
      status: n.data.status ?? "unscanned",
      ports: (n.data.ports ?? []).map((p) => ({ port: p.port, service: p.service })),
    })),
    findings: sortedFindings(findings).map((f) => ({
      title: f.title,
      severity: f.severity,
      status: f.status,
      hosts: assetNames(f, nodes),
      cwe: f.cwe ?? "",
      cve: f.cve ?? "",
      cvss: f.cvss ? baseScore(parseVector(f.cvss)) : null,
      cvssVector: f.cvss ?? "",
      description: f.description,
      remediation: f.remediation ?? "",
      references: (f.references ?? []).map((r) => r.trim()).filter(Boolean),
    })),
    credentials: creds.map((c) => ({
      username: c.username,
      secret: redact ? REDACTED : c.secret,
      type: c.type,
      domain: c.domain,
      source: c.source,
      worksOn: c.worksOn,
    })),
  }
}

export function reportJson(nodes: HostNode[], findings: Finding[], creds: Credential[], redact = false): string {
  return JSON.stringify(reportData(nodes, findings, creds, redact), null, 2)
}

function cell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

function csv(header: string[], rows: string[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")
}

export function hostsCsv(nodes: HostNode[]): string {
  const rows = nodes.filter(REAL_HOST).map((n) => [
    n.data.hostname || n.data.label,
    n.data.ip ?? "",
    n.data.os ?? "",
    n.data.status ?? "unscanned",
    (n.data.ports ?? []).map((p) => p.port).join(" "),
  ])
  return csv(["label", "ip", "os", "status", "ports"], rows)
}

export function findingsCsv(findings: Finding[], nodes: HostNode[]): string {
  const rows = sortedFindings(findings).map((f) => [
    f.title,
    f.severity,
    f.status,
    assetNames(f, nodes),
    f.cwe ?? "",
    f.cve ?? "",
    f.cvss ? String(baseScore(parseVector(f.cvss))) : "",
    f.description,
    f.remediation ?? "",
    (f.references ?? []).map((r) => r.trim()).filter(Boolean).join(" "),
  ])
  return csv(
    ["title", "severity", "status", "hosts", "cwe", "cve", "cvss", "description", "remediation", "references"],
    rows
  )
}

export function credsCsv(creds: Credential[], redact = false): string {
  const rows = creds.map((c) => [c.username, redact ? REDACTED : c.secret, c.type, c.domain, c.source, c.worksOn.join(" ")])
  return csv(["username", "secret", "type", "domain", "source", "worksOn"], rows)
}
