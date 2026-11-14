import { Credential, Finding, SEVERITIES } from "../intel/types";
import { HostNode } from "../canvas/types";
import { baseScore, parseVector } from "../../lib/cvss";

export const REDACTED = "[redacted]"

function hostLabel(n: HostNode): string {
  return n.data.hostname || n.data.ip || n.data.label
}

export function assetNames(f: Finding, nodes: HostNode[]): string {
  const labels = (f.assets ?? [])
    .map((id) => nodes.find((n) => n.id === id))
    .filter((n): n is HostNode => !!n)
    .map(hostLabel)
  return labels.length ? labels.join(", ") : f.host ?? ""
}

export function hostTable(nodes: HostNode[]): string {
  const hosts = nodes.filter((n) => !["note", "command", "group", "attacker"].includes(n.data.type) && (n.data.ip || n.data.hostname))
  if (hosts.length === 0) return "_No hosts recorded._"
  const rows = hosts.map((n) => {
    const d = n.data
    const ports = (d.ports ?? []).map((p) => p.port).join(", ")
    return `| ${d.hostname || d.label} | ${d.ip ?? ""} | ${d.os ?? ""} | ${d.status ?? "unscanned"} | ${ports} |`
  })
  return ["| Host | IP | OS | Status | Open ports |", "|---|---|---|---|---|", ...rows].join("\n")
}

export function findingsTable(findings: Finding[], nodes: HostNode[]): string {
  if (findings.length === 0) return "_No findings recorded._"
  const sorted = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
  const rows = sorted.map((f) => `| ${f.title || "(untitled)"} | ${f.severity} | ${assetNames(f, nodes)} | ${f.status} |`)
  return ["| Finding | Severity | Host | Status |", "|---|---|---|---|", ...rows].join("\n")
}

export function findingsDetail(findings: Finding[], nodes: HostNode[]): string {
  if (findings.length === 0) return "_No findings recorded._"
  const sorted = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
  return sorted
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

export function credsAppendix(creds: Credential[], redact = false): string {
  if (creds.length === 0) return "_No credentials recorded._"
  const rows = creds.map(
    (c) => `| ${c.domain ? c.domain + "\\\\" : ""}${c.username} | ${redact ? REDACTED : c.secret} | ${c.type} | ${c.worksOn.join(", ")} |`
  )
  return ["| Account | Secret | Type | Works on |", "|---|---|---|---|", ...rows].join("\n")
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

export function coverBlock(c: CoverInfo): string {
  const lines: string[] = []
  if (c.classification) lines.push(`**${c.classification}**`, "")
  if (c.logo) lines.push(`![[${c.logo}]]`, "")
  lines.push(`# ${c.title}`)
  if (c.subtitle) lines.push("", `_${c.subtitle}_`)
  const meta = [c.author, c.date].filter(Boolean).join(" · ")
  if (meta) lines.push("", meta)
  lines.push("", "---", "")
  return lines.join("\n")
}

export function frontMatter(title: string, author: string, date: string, cover = false): string {
  if (cover) return ["---", "toc: true", "---", ""].join("\n")
  return ["---", `title: "${title}"`, `author: "${author}"`, `date: "${date}"`, "titlepage: true", "toc: true", "---", ""].join("\n")
}
