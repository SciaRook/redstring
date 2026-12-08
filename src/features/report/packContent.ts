import type { ReportPack } from "./packs"

function slug(s: string): string {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "report"
}

const oscpPack: ReportPack = {
  title: (c) => `${c.id} Exam Report`,
  filename: (c) => `OSCP-${c.id}-Exam-Report.pdf`,
  auto: { "auto-host-details": false, "auto-findings": false, "auto-findings-detail": false },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents every step taken during the OSCP examination to compromise the hosts in the exam network. It is graded on the correctness and completeness of the methodology, each vulnerability is explained and reproduced in full from initial access to the highest privilege obtained with the exact commands used and their output.`,
    },
    {
      id: "objective",
      title: "Objective",
      on: true,
      body: `The objective is to enumerate the exam targets, gain access, and escalate privileges where possible, documenting each step so the work could be repeated exactly. The contents of every local.txt and proof.txt obtained are captured as proof of the access achieved.`,
    },
    {
      id: "requirements",
      title: "Requirements",
      on: true,
      body: `This report contains:\n\n- A high-level summary of the results and non-technical recommendations.\n- The methodology and a detailed, reproducible walkthrough of each target.\n- A screenshot of the contents of each local.txt and proof.txt, shown in an interactive shell alongside the output of \`whoami\` / \`id\` and \`ipconfig\` / \`ip addr\` on the target.\n- The commands, code and output used at every stage.`,
    },
    {
      id: "summary",
      title: "High-Level Summary",
      on: true,
      body: `_${c.author} · ${c.date}_\n\nState how many targets were compromised and the level of access reached on each, then describe the path to each compromise in a sentence or two of plain language. The technical detail belongs in the methodology. The targets assessed are listed below.`,
    },
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Short, non-technical guidance on the weaknesses that led to compromise: missing patches, weak or reused credentials, excessive privileges and/or unhardened services. The per-step technical detail is in the methodology.`,
    },
  ],
  tail: () => [
    {
      id: "methodology",
      title: "Methodology",
      on: true,
      body: `Each target was approached the same way and is documented in that order below: network and service enumeration, identification and exploitation of a vulnerability for initial access, capture of local.txt, privilege escalation, and capture of proof.txt. Each step is shown with the commands used and their results.`,
    },
    {
      id: "recon",
      title: "Information Gathering",
      on: true,
      body: `The network-wide enumeration that identified the targets and their attack surface: host discovery and the port and service scans used, with the commands and their output. Enumeration specific to a single host is documented within that host's section.`,
    },
  ],
}

const htbPack: ReportPack = {
  title: (c) => `${c.id} HTB Writeup`,
  filename: (c) => `HTB-${slug(c.id)}-Writeup.pdf`,
  auto: { "auto-host-details": false, "auto-findings": false },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This writeup documents the compromise of the Hack The Box target(s) in ${c.id}, from enumeration to root, with each step shown so it can be repeated.`,
    },
    {
      id: "summary",
      title: "Summary",
      on: true,
      body: `_${c.author} · ${c.date}_\n\nIn a few lines: which boxes were solved, the user and root flags captured, and the one or two techniques that mattered most.`,
    },
  ],
  tail: () => [
    {
      id: "takeaways",
      title: "Key Takeaways",
      on: true,
      body: `The techniques worth remembering from these boxes, and anything to revisit or practise further.`,
    },
  ],
}

const labPack: ReportPack = {
  title: (c) => `${c.id} Lab Report`,
  filename: (c) => `${slug(c.id)}-Lab-Report.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report records the work performed against the ${c.id} lab network, with each target enumerated, exploited and escalated, and every step documented so it can be repeated.`,
    },
    {
      id: "summary",
      title: "Summary",
      on: true,
      body: `_${c.author} · ${c.date}_\n\nSummarise the machines compromised, the access reached on each, and the main techniques used.`,
    },
  ],
  tail: () => [
    {
      id: "takeaways",
      title: "Key Takeaways",
      on: true,
      body: `The recurring weaknesses and techniques across the lab, and what they map to in a real environment.`,
    },
  ],
}

const execSummary = (c: { author: string; date: string }, subject: string) =>
  `_${c.author} · ${c.date}_\n\nWritten for a non-technical reader. State the overall risk to ${subject} in a sentence, how many findings were raised at each severity, and (in two or three short paragraphs) the issues that matter most, what they would let an attacker do, and whether the agreed objectives were met. Keep the technical detail for the findings below.`

const networkPack: ReportPack = {
  title: (c) => `${c.id} Internal Penetration Test Report`,
  filename: (c) => `${slug(c.id)}-Internal-Pentest.pdf`,
  auto: { "auto-findings-detail": true },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report presents the results of the internal penetration test conducted for ${c.id}: the scope and approach, the weaknesses identified, the impact demonstrated, and the steps recommended to address them.`,
    },
    {
      id: "scope",
      title: "Scope and Rules of Engagement",
      on: true,
      body: `The in-scope subnets and hosts, the testing window, the position the test was conducted from, and the agreed rules of engagement, including anything explicitly out of scope and any constraints on testing.`,
    },
    {
      id: "methodology",
      title: "Methodology",
      on: true,
      body: `Testing followed a structured, goal-oriented approach: host discovery and service enumeration, assessment of each exposed service, exploitation of identified weaknesses to demonstrate impact, and lateral movement and privilege escalation to establish how far an attacker could reach from the starting position.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: execSummary(c, "the internal network"),
    },
  ],
  tail: () => [
    {
      id: "remediation",
      title: "Remediation Summary",
      on: true,
      body: `The findings grouped by the action that resolves them, most important first. This way, remediation can be planned as a short list of changes rather than one task per finding. Per-finding fixes are given with each finding above.`,
    },
  ],
}

const webappPack: ReportPack = {
  title: (c) => `${c.id} Web Application Assessment`,
  filename: (c) => `${slug(c.id)}-Webapp-Assessment.pdf`,
  auto: { "auto-findings-detail": true },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the security assessment of the ${c.id} web application: its scope, the testing approach, the vulnerabilities identified and their impact, and the recommended remediation.`,
    },
    {
      id: "scope",
      title: "Scope and Objectives",
      on: true,
      body: `The application and its URLs, the roles and accounts tested, whether testing was authenticated, any APIs in scope, and the objectives of the assessment. Note anything excluded, such as destructive testing or third-party components.`,
    },
    {
      id: "methodology",
      title: "Methodology",
      on: true,
      body: `Testing followed the OWASP Web Security Testing Guide, covering configuration, authentication and session management, authorization and access control, input validation and injection, and business-logic flaws, combining automated discovery with manual verification so every reported issue was confirmed by hand.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: execSummary(c, "the application"),
    },
  ],
  tail: () => [
    {
      id: "remediation",
      title: "Remediation Summary",
      on: true,
      body: `The fixes prioritised by severity and effort, with any systemic causes (for example a shared framework or input-handling pattern) called out so one change can close several findings.`,
    },
  ],
}

const forensicsPack: ReportPack = {
  title: (c) => `${c.id} Forensic Investigation Report`,
  filename: (c) => `${slug(c.id)}-Forensics-Report.pdf`,
  auto: { "auto-findings": false },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the digital forensic investigation of ${c.id}: what was asked, what was examined, how the evidence was handled, and what was determined.`,
    },
    {
      id: "evidence",
      title: "Scope and Evidence",
      on: true,
      body: `The systems and media examined, how each item was acquired and verified (with hashes), and the chain of custody maintained throughout.\n\n{{custody}}`,
    },
    {
      id: "timeline",
      title: "Timeline",
      on: true,
      body: `The sequence of events reconstructed from the artefacts, each entry timestamped and attributed to its source so the conclusions can be traced back to evidence.\n\n{{timeline}}`,
    },
    {
      id: "summary",
      title: "Summary of Findings",
      on: true,
      body: `_${c.author} · ${c.date}_\n\nWhat was determined, stated plainly: the key artefacts, what they show, and the conclusions drawn, separating fact from inference.`,
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Containment and remediation for what was found, and the changes that would prevent recurrence or improve the ability to investigate next time.`,
    },
  ],
}

const redTeamPack: ReportPack = {
  title: (c) => `${c.id} Red Team Operation Report`,
  filename: (c) => `${slug(c.id)}-Redteam-Report.pdf`,
  auto: { "auto-findings-detail": true },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the red team operation conducted for ${c.id}: the objectives, the path taken to reach them, and what the operation revealed about the organisation's ability to prevent, detect and respond.`,
    },
    {
      id: "objectives",
      title: "Objectives and Rules of Engagement",
      on: true,
      body: `The agreed objectives (the "crown jewels"), the authorised scope, and the rules of engagement, including the deconfliction process and any activity that was off-limits.\n\n{{objectives}}`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: `_${c.author} · ${c.date}_\n\nFor leadership: whether each objective was met, the shortest path an attacker needed to reach it, and how the organisation's detection and response performed along the way. State the handful of changes that would have broken the attack path.`,
    },
    {
      id: "narrative",
      title: "Attack Narrative",
      on: true,
      body: `The operation told as a story from initial access to objective, each step mapped to its MITRE ATT&CK tactic and technique, with what was attempted, what worked, and whether it was detected.`,
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Improvements to prevention, detection and response, prioritised by the gaps the operation exposed, framed as the controls that would have stopped or surfaced each stage of the attack path.`,
    },
  ],
}

export const genericPack: ReportPack = {
  title: (c) => `${c.id} Penetration Test Report`,
  filename: (c) => `${slug(c.id)}-Report.pdf`,
  auto: { "auto-findings-detail": true },
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the penetration test performed for ${c.id}: the scope and approach, the weaknesses identified and their impact, and the recommended remediation.`,
    },
    {
      id: "scope",
      title: "Scope and Objectives",
      on: true,
      body: `The agreed scope, the in-scope targets and the rules of engagement, the position testing was conducted from, and the objectives of the assessment.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: execSummary(c, "the assessed environment"),
    },
  ],
  tail: () => [
    {
      id: "remediation",
      title: "Remediation Summary",
      on: true,
      body: `The findings grouped by the action that resolves them, most important first. Per-finding remediation is given with each finding above.`,
    },
  ],
}

export const PACKS: Record<string, ReportPack> = {
  oscp: oscpPack,
  htb: htbPack,
  lab: labPack,
  network: networkPack,
  webapp: webappPack,
  forensics: forensicsPack,
  redteam: redTeamPack,
  generic: genericPack,
}
