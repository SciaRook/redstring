export type SecretType = "password" | "hash" | "key" | "token"
export type Severity = "info" | "low" | "medium" | "high" | "critical"
export type FindingStatus = "open" | "exploited" | "reported"

export interface Credential {
  id: string
  username: string
  secret: string
  type: SecretType
  domain: string
  source: string
  worksOn: string[]
  notes: String
}

export interface Finding {
  id: string
  title: string
  severity: Severity
  host: string
  status: FindingStatus
  description: string
}

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"]
export const SECRET_TYPES: SecretType[] = ["password", "hash", "key", "token"]
export const FINDING_STATUSES: FindingStatus[] = ["open", "exploited", "reported"]

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "#e23b3b",
  high: "#f0883e",
  medium: "#d29922",
  low: "#4493f8",
  info: "#8b97a7",
}

export function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
}
