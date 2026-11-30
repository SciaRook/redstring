import type { Credential, FindingStatus, HashFormat, SecretType, Severity } from "../../lib/api"

export type { Credential, EvidenceItem, Finding, FindingStatus, HashFormat, SecretType, Severity } from "../../lib/api"

export const HASH_FORMATS: HashFormat[] = [
  "ntlm",
  "ntlmv2",
  "lm",
  "netntlmv1",
  "netntlmv2",
  "kerberos",
  "dcc2",
  "bcrypt",
  "md5",
  "sha",
  "other",
]

// Split an "LM:NT" hash into its parts; a lone value is treated as the NT hash.
export function splitNtlm(secret: string): { lm?: string; ntlm?: string } {
  const s = secret.trim()
  if (!s) return {}
  const i = s.indexOf(":")
  if (i >= 0) {
    const lm = s.slice(0, i).trim()
    const ntlm = s.slice(i + 1).trim()
    return { lm: lm || undefined, ntlm: ntlm || undefined }
  }
  return { ntlm: s }
}

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"]

export function sortBySeverity<T extends { severity: Severity }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
}

// Template severity is a free-form string. Keep only the known values
export function coerceSeverity(value: string): Severity {
  return SEVERITIES.find((s) => s === value) ?? "medium"
}
export const SECRET_TYPES: SecretType[] = ["password", "hash", "key", "token"]
export const FINDING_STATUSES: FindingStatus[] = ["open", "exploited", "reported"]

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "var(--sev-critical)",
  high: "var(--sev-high)",
  medium: "var(--sev-medium)",
  low: "var(--sev-low)",
  info: "var(--sev-info)",
}

export function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
}

export function newCredential(details: Partial<Omit<Credential, "id">> = {}): Credential {
  return { id: newId("c"), username: "", secret: "", type: "password", domain: "", source: "", worksOn: [], notes: "", ...details }
}

export function accountLabel(credential: Credential, noUserText: string): string {
  const domain = credential.domain ? `${credential.domain}\\` : ""
  return `${domain}${credential.username || noUserText}`
}

export function linkedCredentials(nodeId: string, creds: Credential[]): Credential[] {
  return creds.filter((credential) => credential.worksOn.includes(nodeId))
}

export function primaryCredential(nodeId: string, chosenId: string | undefined, creds: Credential[]): Credential | undefined {
  const linked = linkedCredentials(nodeId, creds)
  return linked.find((credential) => credential.id === chosenId) ?? (linked.length === 1 ? linked[0] : undefined)
}
