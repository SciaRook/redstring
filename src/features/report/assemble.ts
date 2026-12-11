import { Credential, Finding, sortBySeverity, SEVERITIES } from "../intel/types";
import { hostDisplayName, isAddressedHost, isMachineNode, type CanvasNode } from "../canvas/nodeData";
import { filledFields, type FilledField } from "../canvas/nodeFields";
import { nodeCategory, NODE_CATEGORIES, type MachineType } from "../canvas/nodeTypes";
import { baseScore, parseVector } from "../../lib/cvss";
import { markdownTable } from "../../lib/markdownTable";

export const REDACTED = "[redacted]"

// IDs of deleted nodes are skipped
export function machineNames(ids: string[], nodes: CanvasNode[]): string[] {
  const machines = new Map(nodes.filter(isMachineNode).map((n) => [n.id, n.data]))
  return ids.flatMap((id) => {
    const machine = machines.get(id)
    return machine ? [hostDisplayName(machine)] : []
  })
}

export function assetNames(f: Finding, nodes: CanvasNode[]): string {
  const labels = machineNames(f.assets ?? [], nodes)
  return labels.length ? labels.join(", ") : f.host ?? ""
}

export function hostTable(nodes: CanvasNode[]): string {
  const hosts = nodes.filter(isAddressedHost)
  if (hosts.length === 0) return "_No hosts recorded._"
  const rows = hosts.map(({ data }) => {
    const ports = (data.ports ?? []).map((p) => p.port).join(", ")
    return [data.hostname || data.label, data.ip ?? "", data.os ?? "", data.status, ports]
  })
  return markdownTable(["Host", "IP", "OS", "Status", "Open ports"], rows)
}

export type NodeDetails = { name: string; type: MachineType; fields: FilledField[] }

export function nodeDetails(nodes: CanvasNode[], redact: boolean): NodeDetails[] {
  return nodes.filter(isMachineNode).flatMap(({ data }) => {
    const fields = filledFields(data.type, data.fields).map((filled) =>
      redact && filled.field.input === "secret" ? { ...filled, value: REDACTED } : filled
    )
    return fields.length > 0 ? [{ name: hostDisplayName(data), type: data.type, fields }] : []
  })
}

type Translate = (key: string) => string

function nodeDetailsMarkdown({ name, type, fields }: NodeDetails, t: Translate): string {
  const typeName = t(`canvas.nodeTypes.${type}`)
  const label = (key: string) => t(`canvas.fields.${type}.${key}.label`)
  const values = fields
    .filter(({ field }) => field.input !== "flag")
    .flatMap(({ field, value }) =>
      Array.isArray(value)
        ? [`- **${label(field.key)}:**`, ...value.map((line) => `  - ${line}`)]
        : [`- **${label(field.key)}:** ${String(value)}`]
    )
  const flags = fields.filter(({ field }) => field.input === "flag").map(({ field }) => `- ${label(field.key)}`)
  const heading = name ? `${name} (${typeName})` : typeName
  return [`#### ${heading}`, "", ...values, ...flags].join("\n")
}

export function hostDetails(details: NodeDetails[], t: Translate): string {
  if (details.length === 0) return `_${t("report.noHostDetails")}_`
  const blocks: string[] = []
  for (const category of NODE_CATEGORIES) {
    const group = details.filter((node) => nodeCategory(node.type) === category)
    if (group.length === 0) continue
    blocks.push(`### ${t(`canvas.categories.${category}`)}`)
    for (const node of group) blocks.push(nodeDetailsMarkdown(node, t))
  }
  return blocks.join("\n\n")
}

export function findingsTable(findings: Finding[], nodes: CanvasNode[]): string {
  if (findings.length === 0) return "_No findings recorded._"
  const rows = sortBySeverity(findings).map((f) => [f.title || "(untitled)", f.severity, assetNames(f, nodes), f.status])
  return markdownTable(["Finding", "Severity", "Host", "Status"], rows)
}

export function severitySummary(findings: Finding[]): string {
  if (findings.length === 0) return "No findings recorded."
  return SEVERITIES.map((s) => ({ s, n: findings.filter((f) => f.severity === s).length }))
    .filter((c) => c.n > 0)
    .map((c) => `${c.n} ${c.s}`)
    .join(" · ")
}

export function findingsDetail(findings: Finding[], nodes: CanvasNode[]): string {
  if (findings.length === 0) return "_No findings recorded._"
  return sortBySeverity(findings)
    .map((f) => {
      const lines: string[] = [`### ${f.title || "(untitled)"}`]
      const meta = [`**Severity:** ${f.severity}`, `**Status:** ${f.status}`]
      const assets = assetNames(f, nodes)
      if (assets) meta.push(`**Host:** ${assets}`)
      if (f.cvss) meta.push(`**CVSS:** ${baseScore(parseVector(f.cvss)).toFixed(1)} (${f.cvss})`)
      if (f.cwe) meta.push(`**CWE:** ${f.cwe}`)
      if (f.cve) meta.push(`**CVE:** ${f.cve}`)
      lines.push(meta.join(" · "))
      if (f.description) lines.push("", f.description)
      if (f.impact) lines.push("", "**Impact**", "", f.impact)
      if (f.remediation) lines.push("", "**Remediation**", "", f.remediation)
      const refs = (f.references ?? []).map((r) => r.trim()).filter(Boolean)
      if (refs.length) lines.push("", "**References**", "", ...refs.map((r) => `- ${r}`))
      const shots = f.evidence ?? []
      if (shots.length) {
        lines.push("", "**Evidence**")
        for (const ev of shots) {
          lines.push("", `![[${ev.image}]]`)
          if (ev.caption) lines.push("", `*${ev.caption}*`)
        }
      }
      return lines.join("\n")
    })
    .join("\n\n")
}

function breakable(s: string): string {
  return s.replace(/([.@_:/-]|\\\\)/g, "$1​")
}

export function credsAppendix(creds: Credential[], nodes: CanvasNode[], redact = false): string {
  if (creds.length === 0) return "_No credentials recorded._"
  const rows = creds.map((c) => [
    breakable(`${c.domain ? c.domain + "\\\\" : ""}${c.username}`),
    redact ? REDACTED : c.secret,
    c.type,
    machineNames(c.worksOn, nodes).join(", "),
  ])
  return markdownTable(["Account", "Secret", "Type", "Works on"], rows)
}

const IMG = /!\[([^\]]*)\]\(([^)]+)\)/g

export function numberFigures(md: string): string {
  let n = 0
  return md.replace(IMG, (_m, alt: string, url: string) => {
    n++
    const caption = alt && !/^figure \d+/i.test(alt) ? `Figure ${n}: ${alt}` : alt || `Figure ${n}`
    return `![${caption}](${url})`
  })
}

export interface CoverInfo {
  title: string
  subtitle: string
  classification: string
  author: string
  date: string
  logo: string
}

function metaLine(key: string, value: string): string {
  return `${key}: "${value.replace(/"/g, '\\"')}"`
}

export function frontMatter(title: string, author: string, date: string): string {
  return ["---", metaLine("title", title), metaLine("author", author), metaLine("date", date), "titlepage: true", "toc: true", "toc-own-page: true", "---", ""].join("\n")
}

export function coverFrontMatter(c: CoverInfo, logoPath: string): string {
  const lines = ["---", metaLine("title", c.title)]
  if (c.subtitle) lines.push(metaLine("subtitle", c.subtitle))
  if (c.classification) lines.push(metaLine("classification", c.classification))
  lines.push(metaLine("author", c.author), metaLine("date", c.date))
  if (logoPath) lines.push(metaLine("titlepage-logo", logoPath))
  lines.push("titlepage: true", "toc: true", "toc-own-page: true", "---", "")
  return lines.join("\n")
}
