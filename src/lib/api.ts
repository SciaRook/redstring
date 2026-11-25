// Stable api.* surface over the generated bindings so no component holds a raw
// invoke or a hand-written Rust type.
//
// Serialize variants are the populated read shape
// Deserialize args accept them too.
import { commands, Value } from "../bindings"

export type { Hit, SyncStats, NoteEntry, ScanHost, ScanPort, Snapshot, NameIndex, ImportedFinding, ImportResult } from "../bindings"
export type { Settings_Serialize as Settings } from "../bindings"
export type { CaseMeta_Serialize as CaseMeta } from "../bindings"
export type { Engagement_Serialize as Engagement } from "../bindings"
export type { CaseData_Serialize as CaseData } from "../bindings"
export type { RuleSet_Serialize as RuleSet } from "../bindings"
export type { RuleOut_Serialize as Rule } from "../bindings"
export type { Step_Serialize as Step } from "../bindings"
export type { Tunnel_Serialize as Tunnel } from "../bindings"
export type { ServiceEntry_Serialize as ServiceEntry } from "../bindings"
export type { Template_Serialize as FindingTemplate } from "../bindings"
export type { Library_Serialize as FindingLibrary } from "../bindings"
export type { SourceStatus as ReferenceSource } from "../bindings"
export type { ReportPaths_Serialize as ReportPaths, EnvInfo, CodeBlock } from "../bindings"
export type { Credential_Serialize as Credential, Finding_Serialize as Finding } from "../bindings"
export type { EvidenceItem_Serialize as EvidenceItem } from "../bindings"
export type {
  ActivityEntry,
  ActivityKind,
  AppError,
  Cover,
  CustodyItem,
  ExamProgress,
  FindingStatus,
  HashFormat,
  HostProgress,
  MachineProgress,
  Objective,
  ObjectiveStatus,
  ReportState,
  SecretType,
  Severity,
  TimelineEvent,
  TimelinePhase,
} from "../bindings"

export const api = {
  getSettings: commands.getSettings,
  saveSettings: commands.saveSettings,
  listCases: commands.listCases,
  createCase: commands.createCase,
  loadCase: commands.loadCase,
  deleteCase: commands.deleteCase,
  deleteAllCases: commands.deleteAllCases,
  addNote: commands.addNote,
  deleteNote: commands.deleteNote,
  renameNote: commands.renameNote,
  readNote: commands.readNote,
  writeNote: commands.writeNote,
  saveImage: commands.saveImage,
  readCanvas: commands.readCanvas,
  writeCanvas: (caseName: string, canvas: unknown) => commands.writeCanvas(caseName, canvas as Value),
  readSession: commands.readSession,
  writeSession: (caseName: string, session: unknown) => commands.writeSession(caseName, session as Value),
  saveCaseMeta: commands.saveCaseMeta,
  syncIndex: commands.syncIndex,
  nameIndex: commands.nameIndex,
  search: (query: string, filter: string, limit?: number) => commands.search(query, filter, limit ?? null),
  noteCodeBlocks: commands.noteCodeBlocks,
  readCreds: commands.readCreds,
  writeCreds: commands.writeCreds,
  readFindings: commands.readFindings,
  writeFindings: commands.writeFindings,
  readObjectives: commands.readObjectives,
  writeObjectives: commands.writeObjectives,
  readActivity: commands.readActivity,
  writeActivity: commands.writeActivity,
  readReportState: commands.readReportState,
  writeReportState: commands.writeReportState,
  readTimeline: commands.readTimeline,
  writeTimeline: commands.writeTimeline,
  readCustody: commands.readCustody,
  writeCustody: commands.writeCustody,
  readChecklist: commands.readChecklist,
  writeChecklist: commands.writeChecklist,
  readExamProgress: commands.readExamProgress,
  writeExamProgress: commands.writeExamProgress,
  readHostProgress: commands.readHostProgress,
  writeHostProgress: commands.writeHostProgress,
  loadRules: commands.loadRules,
  serviceMap: commands.serviceMap,
  loadFindingLibrary: commands.loadFindingLibrary,
  exportReport: commands.exportReport,
  exportData: commands.exportData,
  exportImage: commands.exportImage,
  environment: commands.environment,
  importScan: commands.importScan,
  snapshotCase: commands.snapshotCase,
  listSnapshots: commands.listSnapshots,
  restoreSnapshot: commands.restoreSnapshot,
  exportCase: commands.exportCase,
  exportAll: commands.exportAll,
  referenceSources: commands.referenceSources,
  syncReference: commands.syncReference,
  removeReference: commands.removeReference,
  readReference: commands.readReference,
}
