import { Credential, Finding, SEVERITIES } from "../intel/types";
import { HostNode } from "../canvas/types";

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

export function findingsTable(findings: Finding[]): string {
  if (findings.length === 0) return "_No findings recorded._"
  const sorted = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
  const rows = sorted.map((f) => `| ${f.title || "(untitled)"} | ${f.severity} | ${f.host} | ${f.status} |`)
  return ["| Finding | Severity | Host | Status |", "|---|---|---|---|", ...rows].join("\n")
}

export function credsAppendix(creds: Credential[]): string {
  if (creds.length === 0) return "_No credentials recorded._"
  const rows = creds.map(
    (c) => `| ${c.domain ? c.domain + "\\\\" : ""}${c.username} | ${c.secret} | ${c.type} | ${c.worksOn.join(", ")} |`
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

export function frontMatter(title: string, author: string, date: string): string {
  return ["---", `title: "${title}"`, `author: "${author}"`, `date: "${date}"`, "titlepage: true", "toc: true", "---", ""].join("\n")
}
