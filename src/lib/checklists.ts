import { getMethodology } from "./methodologies";

export interface ChecklistItem {
  id: string
  label: string
}

export interface ChecklistGroup {
  title: string
  items: ChecklistItem[]
}

const CHECKLISTS: Record<string, ChecklistGroup[]> = {
  network: [
    {
      title: "Scope & discovery",
      items: [
        { id: "net-scope", label: "Scope, targets and rules of engagement recorded" },
        { id: "net-discover", label: "Live hosts discovered across the in-scope ranges" },
        { id: "net-services", label: "Services enumerated on every live host" },
      ],
    },
    {
      title: "Access",
      items: [
        { id: "net-vulns", label: "Vulnerabilities identified and validated" },
        { id: "net-foothold", label: "Initial foothold gained and documented" },
        { id: "net-creds", label: "Credentials captured and safely stored" },
      ],
    },
    {
      title: "Post-exploitation",
      items: [
        { id: "net-privesc", label: "Privilege escalation documented per host" },
        { id: "net-lateral", label: "Lateral movement paths captured" },
        { id: "net-domain", label: "Domain or admin compromise demonstrated where in scope" },
      ],
    },
    {
      title: "Reporting",
      items: [
        { id: "net-evidence", label: "Evidence captured for each compromise" },
        { id: "net-remediation", label: "Remediation guidance written for every finding" },
      ],
    },
  ],
  webapp: [
    {
      title: "Recon & mapping",
      items: [
        { id: "web-recon", label: "Application mapped: endpoints, parameters and roles" },
        { id: "web-config", label: "Server, TLS and configuration reviewed" },
      ],
    },
    {
      title: "Core tests",
      items: [
        { id: "web-authn", label: "Authentication tested: brute force, lockout, reset flows" },
        { id: "web-authz", label: "Authorization and access control tested: IDOR, privilege escalation" },
        { id: "web-session", label: "Session management tested: tokens, fixation, timeout" },
        { id: "web-input", label: "Input validation tested: XSS, SQLi, SSRF, injection" },
        { id: "web-logic", label: "Business logic flaws explored" },
        { id: "web-files", label: "File upload and handling tested" },
      ],
    },
    {
      title: "Reporting",
      items: [
        { id: "web-evidence", label: "Each finding evidenced with request and response" },
        { id: "web-remediation", label: "Remediation guidance written for every finding" },
      ],
    },
  ],
  redteam: [
    {
      title: "Preparation",
      items: [
        { id: "rt-objectives", label: "Objectives and rules of engagement agreed" },
        { id: "rt-opsec", label: "OPSEC and deconfliction process in place" },
        { id: "rt-c2", label: "C2 infrastructure stood up and tested" },
      ],
    },
    {
      title: "Operation",
      items: [
        { id: "rt-access", label: "Initial access achieved" },
        { id: "rt-persist", label: "Persistence established" },
        { id: "rt-privesc", label: "Privileges escalated" },
        { id: "rt-lateral", label: "Lateral movement performed" },
        { id: "rt-objective", label: "Primary objectives reached" },
        { id: "rt-impact", label: "Impact demonstrated: exfil or action on objectives" },
      ],
    },
    {
      title: "Closeout",
      items: [
        { id: "rt-detection", label: "Detection and response observations recorded" },
        { id: "rt-cleanup", label: "Artefacts cleaned up and handed back" },
      ],
    },
  ],
  forensics: [
    {
      title: "Preparation & acquisition",
      items: [
        { id: "fx-scope", label: "Incident scope and objectives defined" },
        { id: "fx-acquire", label: "Evidence acquired from all in-scope systems" },
        { id: "fx-hash", label: "Image integrity hashes verified" },
        { id: "fx-custody", label: "Chain of custody documented for every exhibit" },
      ],
    },
    {
      title: "Analysis",
      items: [
        { id: "fx-timeline", label: "Timeline reconstructed from the artefacts" },
        { id: "fx-ioc", label: "Indicators of compromise identified" },
        { id: "fx-entry", label: "Initial access and root cause determined" },
        { id: "fx-extent", label: "Extent of compromise scoped: accounts, hosts, data" },
      ],
    },
    {
      title: "Reporting",
      items: [
        { id: "fx-findings", label: "Findings and conclusions documented" },
        { id: "fx-recommend", label: "Containment and remediation guidance provided" },
      ],
    },
  ],
}

export function checklistFor(kind: string): ChecklistGroup[] {
  return CHECKLISTS[getMethodology(kind).id] ?? []
}
