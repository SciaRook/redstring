export interface Methodology {
  id: string
  label: string
  description: string
  // Open the Dashboard tab first when a case of this kind is opened with no saved tabs
  dashboardFirst: boolean
  dashboard: "points" | "hosts"
}

export const METHODOLOGIES: Methodology[] = [
  {
    id: "oscp",
    label: "OSCP",
    description: "OffSec OSCP exam or lab: point-scored machines, proof screenshots, exam report.",
    dashboardFirst: true,
    dashboard: "points",
  },
  {
    id: "htb",
    label: "Hack The Box",
    description: "HTB machines or Pro Labs: enumerate, foothold, escalate.",
    dashboardFirst: false,
    dashboard: "points",
  },
  {
    id: "lab",
    label: "Lab",
    description: "A practice lab or course network of targeted machines.",
    dashboardFirst: true,
    dashboard: "points",
  },
  {
    id: "network",
    label: "Internal network",
    description: "An internal network engagement across many hosts and subnets.",
    dashboardFirst: false,
    dashboard: "points",
  },
  {
    id: "webapp",
    label: "Web application",
    description: "A web application assessment: endpoints, auth, injection, logic flaws.",
    dashboardFirst: false,
    dashboard: "hosts",
  },
  {
    id: "forensics",
    label: "Forensics / DFIR",
    description: "Digital forensics or incident response: evidence, timeline, artefacts.",
    dashboardFirst: false,
    dashboard: "hosts",
  },
  {
    id: "redteam",
    label: "Red team",
    description: "An objective-based red team engagement with stealth and OPSEC.",
    dashboardFirst: false,
    dashboard: "hosts",
  },
  {
    id: "generic",
    label: "Generic",
    description: "An general engagement with no preset methodology.",
    dashboardFirst: false,
    dashboard: "hosts",
  },
]

// Old cases were created with these kinds. Map them onto the new ids
const ALIASES: Record<string, string> = { exam: "ocsp" }

const BY_ID: Record<string, Methodology> = Object.fromEntries(
  METHODOLOGIES.map((m) => [m.id, m])
)

export function getMethodology(kind: string): Methodology {
  const id = ALIASES[kind] ?? kind
  return BY_ID[id] ?? BY_ID.generic
}
