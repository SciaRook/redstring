import { Finding, Severity } from "../intel/types";

export type SeverityCounts = Record<Severity, number>

export function severityCounts(findings: Finding[]): SeverityCounts {
  const counts: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const f of findings) counts[f.severity]++
  return counts
}
