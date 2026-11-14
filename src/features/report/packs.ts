import { getMethodology } from "../../lib/methodologies";

export interface Section {
  id: string
  title: string
  body: string
  on: boolean
}

export interface ReportContext {
  author: string
  id: string
  date: string
}

export interface ReportPack {
  title: (ctx: ReportContext) => string
  filename: (ctx: ReportContext) => string
  // Sections before the auto host/finding summaries
  lead: (ctx: ReportContext) => Section[]
  // Sections after them, before per-target notes + appendix
  tail: (ctx: ReportContext) => Section[]
}

function slug(s: string): string {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "report"
}

const oscpPack: ReportPack = {
  title: (c) => `${c.id} Exam Report`,
  filename: (c) => `OSCP-${c.id}-Exam-Report.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `The ${c.id} Exam penetration test report contains all efforts that were conducted in order to pass the exam. This report will be graded from a standpoint of correctness and fullness to all aspects of the test.`,
    },
    {
      id: "objective",
      title: "Objective",
      on: true,
      body: `The objective of this assessment is to perform an internal penetration test against the exam network. The student is tasked with following a methodical approach to enumerate and exploit the provided targets, documenting each step and capturing proof.`
    },
    {
      id: "requirements",
      title: "Requirements",
      on: true,
      body: `The student is required to fill out this report fully and to include the following sections:\n\n- Methodology walkthrough and detailed outline of steps taken\n- Each exploit and proof must be documented with screenshots\n- Any additional items that were not included`,
    },
    {
      id: "summary",
      title: "High-Level Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize the overall result, the number of machines compromised, and the key findings here.`,
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Patch the identified vulnerabilities, enforce least privilege, and apply strong password policies across all hosts.`,
    }
  ]
}

const htbPack: ReportPack = {
  title: (c) => `${c.id} HTB Writeup`,
  filename: (c) => `HTB-${slug(c.id)}-Writeup.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This writeup documents the compromise of the Hack The Box targets in ${c.id}, from enumeration through to root.`,
    },
    {
      id: "approach",
      title: "Approach",
      on: true,
      body: `Each box is enumerated, a foothold is established as an unprivileged user, and privileges are escalated to root. The user and root flags are captured as proof.`,
    },
    {
      id: "summary",
      title: "Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize which boxes were solved, the flags captured, and the key techniques used.`,
    },
  ],
  tail: () => [
    {
      id: "takeaways",
      title: "Key Takeaways",
      on: true,
      body: `Note the techniques practised and anything worth revisiting.`,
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
      body: `This report records the work performed against the ${c.id} lab network.`,
    },
    {
      id: "approach",
      title: "Approach",
      on: true,
      body: `Each target is enumerated, exploited and escalated, with every step documented so it can be repeated.`,
    },
    {
      id: "summary",
      title: "Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize the machines compromised and the main techniques used.`,
    },
  ],
  tail: () => [
    {
      id: "takeaways",
      title: "Key Takeaways",
      on: true,
      body: `Note the techniques practised and the weaknesses worth revisiting.`,
    },
  ],
}

const networkPack: ReportPack = {
  title: (c) => `${c.id} Internal Penetration Test Report`,
  filename: (c) => `${slug(c.id)}-Internal-Pentest.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report presents the results of the internal penetration test conducted for ${c.id}.`,
    },
    {
      id: "scope",
      title: "Scope and Rules of Engagement",
      on: true,
      body: `Record the in-scope subnets and hosts, the testing window, and the agreed rules of engagement.`,
    },
    {
      id: "methodology",
      title: "Methodology",
      on: true,
      body: `Hosts were discovered and enumerated, their services assessed, and identified weaknesses exploited to demonstrate impact and lateral movement across the network.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize the overall security posture of the internal network, the most significant findings and their business impact.`,
    },
  ],
  tail: () => [
    {
      id: "remediation",
      title: "Remediation",
      on: true,
      body: `Prioritized remediation guidance for the findings in this report, ordered by severity.`,
    },
  ],
}

const webappPack: ReportPack = {
  title: (c) => `${c.id} Web Application Assessment`,
  filename: (c) => `${slug(c.id)}-Webapp-Assessment.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the security assessment of the ${c.id} web application.`,
    },
    {
      id: "scope",
      title: "Scope and Objectives",
      on: true,
      body: `Record the application URLs, the user roles tested and whether testing was authenticated, along with the objectives of the assessment.`,
    },
    {
      id: "methodology",
      title: "Methodology",
      on: true,
      body: `Testing follows the OWASP Web Security Testing Guide, covering authentication, access control, injection and business logic flaws.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize the application's security posture and the most significant findings.`,
    },
  ],
  tail: () => [
    {
      id: "remediation",
      title: "Remediation",
      on: true,
      body: `Prioritized remediation guidance for each finding.`,
    },
  ],
}

const forensicsPack: ReportPack = {
  title: (c) => `${c.id} Forensic Investigation Report`,
  filename: (c) => `${slug(c.id)}-Forensics-Report.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the digital forensic investigation of ${c.id}`,
    },
    {
      id: "evidence",
      title: "Scope and evidence",
      on: true,
      body: `Record the systems and media examined, how each item of evidence was acquired, and the chain of custody maintained throughout.`,
    },
    {
      id: "timeline",
      title: "Timeline",
      on: true,
      body: `Reconstruct the sequence of events from the artefacts recovered, with timestamps and the source of each.`
    },
    {
      id: "Summary",
      title: "Summary of Findings",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize what was determined, the key artefacts, and the conclusions drawn.`,
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Containment, remediation and guidance to prevent recurrence.`
    },
  ],
}

const redTeamPack: ReportPack = {
  title: (c) => `${c.id} Red Team Operation Report`,
  filename: (c) => `${slug(c.id)}-Redteam-Report.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the red team operation conducted for ${c.id}.`
    },
    {
      id: "objectives",
      title: "Objectives and Rules of Engagement",
      on: true,
      body: `Record the agreed objectives, the authorised scope, and the rules of engagement including any deconfliction process.`
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize whether the objectives were met, the attack path taken, and the organisation's detection and response.`,
    },
    {
      id: "narrative",
      title: "Attack Narrative",
      on: true,
      body: `Walk through the operation from initial access to objective, mapping each step to its tactic and technique.`
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Improvements to prevention, detection and response, prioritized by the gaps the operation exposed.`,
    },
  ],
}

const genericPack: ReportPack = {
  title: (c) => `${c.id} Penetration Test Report`,
  filename: (c) => `${slug(c.id)}-Report.pdf`,
  lead: (c) => [
    {
      id: "intro",
      title: "Introduction",
      on: true,
      body: `This report documents the penetration test performed for ${c.id}. It describes the scope, approach, results and recommendations of the assessment.`,
    },
    {
      id: "scope",
      title: "Scope and Objectives",
      on: true,
      body: `State the agreed scope, in-scope targets and rules of engagement, and the objectives of this assessment.`,
    },
    {
      id: "summary",
      title: "Executive Summary",
      on: true,
      body: `_Author: ${c.author} · Date: ${c.date}_\n\nSummarize the overall security posture, the most significant findings, and their business impact here.`,
    },
  ],
  tail: () => [
    {
      id: "recommendations",
      title: "Recommendations",
      on: true,
      body: `Prioritized remediation guidance for the findings in this report.`,
    },
  ],
}

const PACKS: Record<string, ReportPack> = {
  oscp: oscpPack,
  htb: htbPack,
  lab: labPack,
  network: networkPack,
  webapp: webappPack,
  forensics: forensicsPack,
  redteam: redTeamPack,
  generic: genericPack,
}

export function getReportPack(kind: string): ReportPack {
  const id = getMethodology(kind).id
  return PACKS[id] ?? PACKS.generic
}
