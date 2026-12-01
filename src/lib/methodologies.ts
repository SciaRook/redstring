import { TabKind } from "./viewKinds"

export interface PointColumn {
  key: "local" | "proof" | "screenshot"
  label: string
}

export interface PointsPreset {
  targetPoints: number
  defaultPoints: number
  columns: PointColumn[]
  reportItems: string[]
  screenshotWarning: string
  passNote?: string
}

export const OSCP_PRESET: PointsPreset = {
  targetPoints: 100,
  defaultPoints: 20,
  columns: [
    { key: "local", label: "local.txt" },
    { key: "proof", label: "proof.txt" },
    { key: "screenshot", label: "Proof screenshot" },
  ],
  reportItems: [
    "Introduction and objective filled in",
    "High-level summary of compromised hosts",
    "Enumeration documented for every target",
    "Every exploit step has a screenshot",
    "local.txt and proof.txt screenshots include ip a or ipconfig",
    "Steps are reproducible by a third party",
    "Privilege escalation documented per host",
    "No template or placeholder sections left",
  ],
  screenshotWarning: "Missing proof screenshot with ip a / ipconfig on:",
  passNote:
    "As of 1 Dec 2026 there is no fixed passing score for exams. Complete as much as you can and submit your report regardless.",
}

const HTB_PRESET: PointsPreset = {
  targetPoints: 100,
  defaultPoints: 20,
  columns: [
    { key: "local", label: "user.txt" },
    { key: "proof", label: "root.txt" },
    { key: "screenshot", label: "Flag screenshot" },
  ],
  reportItems: [
    "Enumeration documented for every box",
    "User flag captured with proof",
    "Privilege escalation to root documented",
    "Steps are reproducible",
  ],
  screenshotWarning: "Missing flag screenshot on:",
}

const NETWORK_PRESET: PointsPreset = {
  targetPoints: 100,
  defaultPoints: 10,
  columns: [
    { key: "local", label: "User access" },
    { key: "proof", label: "Admin / root" },
    { key: "screenshot", label: "Evidence screenshot" },
  ],
  reportItems: [
    "Scope and rules of engagement recorded",
    "Enumeration documented for every host",
    "Each compromise has evidence",
    "Privilege escalation documented per host",
    "Remediation guidance for every finding",
  ],
  screenshotWarning: "Missing evidence screenshot on:",
}

export interface Methodology {
  id: string
  label: string
  description: string
  // The view a new case of this kind opens into when it has no saved tabs
  firstView: TabKind
  dashboard: "points" | "hosts"
  points?: PointsPreset
}

const GENERIC_METHODOLOGY: Methodology = {
  id: "generic",
  label: "Generic",
  description: "A general engagement with no preset methodology.",
  firstView: "dashboard",
  dashboard: "hosts",
}

export const METHODOLOGIES: Methodology[] = [
  {
    id: "oscp",
    label: "OSCP",
    description: "OffSec OSCP exam or lab: point-scored machines, proof screenshots, exam report.",
    firstView: "dashboard",
    dashboard: "points",
    points: OSCP_PRESET,
  },
  {
    id: "htb",
    label: "Hack The Box",
    description: "HTB machines or Pro Labs: enumerate, foothold, escalate.",
    firstView: "dashboard",
    dashboard: "points",
    points: HTB_PRESET,
  },
  {
    id: "lab",
    label: "Lab",
    description: "A practice lab or course network of targeted machines.",
    firstView: "dashboard",
    dashboard: "points",
    points: OSCP_PRESET,
  },
  {
    id: "network",
    label: "Internal network",
    description: "An internal network engagement across many hosts and subnets.",
    firstView: "engagement",
    dashboard: "points",
    points: NETWORK_PRESET,
  },
  {
    id: "webapp",
    label: "Web application",
    description: "A web application assessment: endpoints, auth, injection, logic flaws.",
    firstView: "engagement",
    dashboard: "hosts",
  },
  {
    id: "forensics",
    label: "Forensics / DFIR",
    description: "Digital forensics or incident response: evidence, timeline, artefacts.",
    firstView: "custody",
    dashboard: "hosts",
  },
  {
    id: "redteam",
    label: "Red team",
    description: "An objective-based red team engagement with stealth and OPSEC.",
    firstView: "objectives",
    dashboard: "hosts",
  },
  GENERIC_METHODOLOGY,
]

// Old cases were created with these kinds. Map them onto the new ids
const ALIASES: Record<string, string> = { exam: "oscp" }

const BY_ID: Record<string, Methodology> = Object.fromEntries(
  METHODOLOGIES.map((m) => [m.id, m])
)

const DEFAULT_SURFACE: TabKind[] = [
  "dashboard", "engagement", "canvas", "intel", "commands", "payloads", "overflow", "report",
]

const SURFACES: Record<string, TabKind[]> = {
  oscp: DEFAULT_SURFACE,
  lab: DEFAULT_SURFACE,
  generic: DEFAULT_SURFACE,
  htb: ["dashboard", "canvas", "intel", "commands", "payloads", "cracking", "report"],
  network: ["engagement", "checklist", "dashboard", "canvas", "intel", "commands", "payloads", "cracking", "report"],
  webapp: ["engagement", "checklist", "dashboard", "canvas", "intel", "commands", "payloads", "report"],
  forensics: ["engagement", "checklist", "dashboard", "canvas", "intel", "custody", "timeline", "report"],
  redteam: ["engagement", "checklist", "objectives", "dashboard", "canvas", "intel", "commands", "payloads", "cracking", "report"],
}

export function surfaceFor(kind: string): TabKind[] {
  const id = ALIASES[kind] ?? kind
  return SURFACES[id] ?? DEFAULT_SURFACE
}

export function getMethodology(kind: string): Methodology {
  const id = ALIASES[kind] ?? kind
  return BY_ID[id] ?? GENERIC_METHODOLOGY
}
