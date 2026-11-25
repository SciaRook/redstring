import { Credential, Finding, SEVERITIES } from "../intel/types"
import { isAddressedHost, type CanvasNode } from "../canvas/nodeData"
import { assetNames, machineNames, nodeDetails, REDACTED } from "./assemble"
import { baseScore, parseVector } from "../../lib/cvss"


function sortedFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
}

export function reportData(nodes: CanvasNode[], findings: Finding[], creds: Credential[], redact = false) {
  return {
    hosts: nodes.filter(isAddressedHost).map((n) => ({
      label: n.data.hostname || n.data.label,
      ip: n.data.ip ?? "",
      os: n.data.os ?? "",
      status: n.data.status,
      ports: (n.data.ports ?? []).map((p) => ({ port: p.port, service: p.service })),
    })),
    details: nodeDetails(nodes, redact).map(({ name, type, fields }) => ({
      name,
      type,
      fields: Object.fromEntries(fields.map(({ field, value }) => [field.key, value])),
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
      worksOn: machineNames(c.worksOn, nodes),
    })),
  }
}

export function reportJson(nodes: CanvasNode[], findings: Finding[], creds: Credential[], redact = false): string {
  return JSON.stringify(reportData(nodes, findings, creds, redact), null, 2)
}

function cell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

function csv(header: string[], rows: string[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")
}

export function hostsCsv(nodes: CanvasNode[]): string {
  const rows = nodes.filter(isAddressedHost).map((n) => [
    n.data.hostname || n.data.label,
    n.data.ip ?? "",
    n.data.os ?? "",
    n.data.status,
    (n.data.ports ?? []).map((p) => p.port).join(" "),
  ])
  return csv(["label", "ip", "os", "status", "ports"], rows)
}

export function findingsCsv(findings: Finding[], nodes: CanvasNode[]): string {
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

export function credsCsv(creds: Credential[], nodes: CanvasNode[], redact = false): string {
  const rows = creds.map((c) => [
    c.username,
    redact ? REDACTED : c.secret,
    c.type,
    c.domain,
    c.source,
    machineNames(c.worksOn, nodes).join(" "),
  ])
  return csv(["username", "secret", "type", "domain", "source", "worksOn"], rows)
}
