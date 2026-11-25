export type SecretType = "password" | "hash" | "key" | "token"
export type Severity = "info" | "low" | "medium" | "high" | "critical"
export type FindingStatus = "open" | "exploited" | "reported"

export type HashFormat =
  | "ntlm"
  | "ntlmv2"
  | "lm"
  | "netntlmv1"
  | "netntlmv2"
  | "kerberos"
  | "dcc2"
  | "bcrypt"
  | "md5"
  | "sha"
  | "other"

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

export interface EvidenceItem {
  id: string
  image: string
  caption?: string
}

export interface Credential {
  id: string
  username: string
  secret: string
  type: SecretType
  domain: string
  source: string
  worksOn: string[]
  notes: string
  hashFormat?: HashFormat
  crackedFrom?: string
  capturedVia?: string
  capturedAt?: string
}

export interface Finding {
  id: string
  title: string
  severity: Severity
  host?: string
  status: FindingStatus
  description: string
  cwe?: string
  cve?: string
  references?: string[]
  remediation?: string
  cvss?: string
  assets?: string[]
  evidence?: EvidenceItem[]
}

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"]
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
