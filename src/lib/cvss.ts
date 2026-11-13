export type CvssMetrics = {
  AV: "N" | "A" | "L" | "P"
  AC: "L" | "H"
  PR: "N" | "L" | "H"
  UI: "N" | "R"
  S: "U" | "C"
  C: "N" | "L" | "H"
  I: "N" | "L" | "H"
  A: "N" | "L" | "H"
}

export type CvssRating = "none" | "low" | "medium" | "high" | "critical"

export const DEFAULT_CVSS: CvssMetrics = { AV: "N", AC: "L", PR: "N", UI: "N", S: "U", C: "N", I: "N", A: "N" }

const AV_W: Record<CvssMetrics["AV"], number> = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }
const AC_W: Record<CvssMetrics["AC"], number> = { L: 0.77, H: 0.44 }
const UI_W: Record<CvssMetrics["UI"], number> = { N: 0.85, R: 0.62 }
const CIA_W: Record<CvssMetrics["C"], number> = { N: 0, L: 0.22, H:0.56 }
const PR_U: Record<CvssMetrics["PR"], number> = { N: 0.85, L: 0.62, H: 0.27 }
const PR_C: Record<CvssMetrics["PR"], number> = { N: 0.85, L: 0.68, H: 0.5 }

function roundup(input: number): number {
  const i = Math.round(input * 100000)
  if (i % 10000 === 0) return i / 100000
  return (Math.floor(i / 10000) + 1) / 10
}

export function baseScore(m: CvssMetrics): number {
  const iss = 1 - (1 - CIA_W[m.C]) * (1 - CIA_W[m.I]) * (1 - CIA_W[m.A])
  const impact = m.S === "U" ? 6.42 * iss : 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15)
  if (impact <= 0) return 0
  const pr = (m.S === "C" ? PR_C : PR_U)[m.PR]
  const exploit = 8.22 * AV_W[m.AV] * AC_W[m.AC] * pr * UI_W[m.UI]
  const raw = m.S === "U" ? Math.min(impact + exploit, 10) : Math.min(1.08 * (impact + exploit), 10)
  return roundup(raw)
}

export function cvssRating(score: number): CvssRating {
  if (score <= 0) return "none"
  if (score < 4) return "low"
  if (score < 7) return "medium"
  if (score < 9) return "high"
  return "critical"
}

export function buildVector(m: CvssMetrics): string {
  return `CVSS:3.1/AV:${m.AV}/AC:${m.AC}/PR:${m.PR}/UI:${m.UI}/S:${m.S}/C:${m.C}/I:${m.I}/A:${m.A}`
}

export function parseVector(v: string): CvssMetrics {
  const map: Record<string, string> = {}
  for (const part of v.split("/")) {
    const [k, val] = part.split(":")
    if (k && val) map[k] = val
  }
  const pick = <K extends keyof CvssMetrics>(k: K): CvssMetrics[K] =>
    (map[k] as CvssMetrics[K]) ?? DEFAULT_CVSS[k]
  return { AV: pick("AV"), AC: pick("AC"), PR: pick("PR"), UI: pick("UI"), S: pick("S"), C: pick("C"), I: pick("I"), A: pick("A") }
}

export const CVSS_METRICS: { key: keyof CvssMetrics; label: string; options: { v: string; label: string }[] }[] = [
  { key: "AV", label: "Attack Vector", options: [{ v: "N", label: "Network" }, { v: "A", label: "Adjacent" }, { v: "L", label: "Local" }, { v: "P", label: "Physical" }] },
  { key: "AC", label: "Attack Complexity", options: [{ v: "L", label: "Low" }, { v: "H", label: "High" }] },
  { key: "PR", label: "Privileges Required", options: [{ v: "N", label: "None" }, { v: "L", label: "Low" }, { v: "H", label: "High" }] },
  { key: "UI", label: "User Interaction", options: [{ v: "N", label: "None" }, { v: "R", label: "Required" }] },
  { key: "S", label: "Scope", options: [{ v: "U", label: "Unchanged" }, { v: "C", label: "Changed" }] },
  { key: "C", label: "Confidentiality", options: [{ v: "N", label: "None" }, { v: "L", label: "Low" }, { v: "H", label: "High" }] },
  { key: "I", label: "Integrity", options: [{ v: "N", label: "None" }, { v: "L", label: "Low" }, { v: "H", label: "High" }] },
  { key: "A", label: "Availability", options: [{ v: "N", label: "None" }, { v: "L", label: "Low" }, { v: "H", label: "High" }] },
]
