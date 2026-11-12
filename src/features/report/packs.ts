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
  generic: genericPack,
}

export function getReportPack(kind: string): ReportPack {
  const id = getMethodology(kind).id
  return PACKS[id] ?? PACKS.generic
}
