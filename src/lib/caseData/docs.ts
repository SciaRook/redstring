import {
  api,
  type ActivityEntry,
  type Credential,
  type CustodyItem,
  type ExamProgress,
  type Finding,
  type HostProgress,
  type Objective,
  type ReportState,
  type TimelineEvent,
} from "../api"
import type { CommandResult } from "../errors"

export type CaseDocName =
  | "credentials"
  | "findings"
  | "objectives"
  | "activity"
  | "reportState"
  | "timeline"
  | "custody"
  | "checklist"
  | "examProgress"
  | "hostProgress"

// The canvas and the open tabs save on their own but report failures like the documents
export type SavedPart = CaseDocName | "canvas" | "session"

export interface CaseDoc<T> {
  name: CaseDocName
  read: (caseName: string) => Promise<CommandResult<T>>
  write: (caseName: string, value: T) => Promise<CommandResult<null>>
}

export const CREDENTIALS: CaseDoc<Credential[]> = { name: "credentials", read: api.readCreds, write: api.writeCreds }
export const FINDINGS: CaseDoc<Finding[]> = { name: "findings", read: api.readFindings, write: api.writeFindings }
export const OBJECTIVES: CaseDoc<Objective[]> = { name: "objectives", read: api.readObjectives, write: api.writeObjectives }
export const ACTIVITY: CaseDoc<ActivityEntry[]> = { name: "activity", read: api.readActivity, write: api.writeActivity }
export const REPORT_STATE: CaseDoc<ReportState> = {
  name: "reportState",
  read: api.readReportState,
  write: api.writeReportState,
}
export const TIMELINE: CaseDoc<TimelineEvent[]> = { name: "timeline", read: api.readTimeline, write: api.writeTimeline }
export const CUSTODY: CaseDoc<CustodyItem[]> = { name: "custody", read: api.readCustody, write: api.writeCustody }
export const CHECKLIST: CaseDoc<string[]> = { name: "checklist", read: api.readChecklist, write: api.writeChecklist }
export const EXAM_PROGRESS: CaseDoc<ExamProgress> = {
  name: "examProgress",
  read: api.readExamProgress,
  write: api.writeExamProgress,
}
export const HOST_PROGRESS: CaseDoc<HostProgress> = {
  name: "hostProgress",
  read: api.readHostProgress,
  write: api.writeHostProgress,
}
