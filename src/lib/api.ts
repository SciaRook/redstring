import { invoke } from "@tauri-apps/api/core"

export interface Settings {
  vaultRoot: string
  casesDir: string
  dataDir: string
  attachmentsDir: string
  indexRoots: string[]
  userRulesDir: string
  lhost: string
  lport: string
  pandocPath: string
  oscpId: string
  author: string
  lastCase: string
}

export interface Engagement {
  client: string
  scope: string
  rulesOfEngagement: string
  start: string
  end: string
  profileId: string
}

export interface CaseMeta {
  name: string
  kind: string
  created: string
  description: string
  engagement: Engagement
  vars: Record<string, string>
}

export interface NoteEntry {
  name: string
  path: string
}

export interface CaseData {
  meta: CaseMeta
  dir: string
  notes: NoteEntry[]
}

export interface Hit {
  path: string
  title: string
  heading: string
  line: number
  snippet: string
  kind: string
  inCode: boolean
}

export interface SyncStats {
  indexed: number
  removed: number
  total: number
}

export interface Step {
  on: string
  label: string
  cmd: string
}

export interface Tunnel {
  tool: string
  kind: string
  from: string
  to: string
  listen: string
  dest: string
}

export interface Rule {
  id: string
  category: string
  title: string
  description: string
  roles: string[]
  inputs: Record<string, string>
  when: string
  steps: Step[]
  tunnel: Tunnel | null
  source: string
  tags: string[]
  origin: string
}

export interface RuleSet {
  rules: Rule[]
  errors: string[]
}

export interface FindingTemplate {
  id: string
  title: string
  severity: string
  description: string
  remediation: string
  cwe: string
  cve: string
  references: string[]
  cvss: string
  origin: string
}

export interface FindingLibrary {
  templates: FindingTemplate[]
  errors: string[]
}

export interface ScanPort {
  port: string
  proto: string
  service: string
  version: string
}

export interface ScanHost {
  ip: string
  hostname: string
  os: string
  ports: ScanPort[]
}

export interface Snapshot {
  name: string
  path: string
  size: number
  modified: number
}

export interface ServiceEntry {
  port: string
  service: string
  label: string
  rules: string[]
  checklist: string[]
}

export interface ReferenceSource {
  id: string
  name: string
  url: string
  license: string
  synced: boolean
  files: number
}

export const api = {
  getSettings: () => invoke<Settings>("get_settings"),
  saveSettings: (value: Settings) => invoke<void>("save_settings", { value }),
  listCases: () => invoke<CaseMeta[]>("list_cases"),
  createCase: (name: string, kind: string, description: string, targets: string[]) =>
    invoke<CaseMeta>("create_case", { name, kind, description, targets }),
  loadCase: (name: string) => invoke<CaseData>("load_case", { name }),
  deleteCase: (name: string) => invoke<void>("delete_case", { name }),
  deleteAllCases: () => invoke<number>("delete_all_cases"),
  addNote: (caseName: string, title: string, template: boolean) =>
    invoke<string>("add_note", { case: caseName, title, template }),
  readNote: (path: string) => invoke<string>("read_note", { path }),
  writeNote: (path: string, content: string) => invoke<void>("write_note", { path, content }),
  saveImage: (caseName: string, dataUrl: string) =>
    invoke<string>("save_image", { case: caseName, dataUrl }),
  readCanvas: (caseName: string) => invoke<any>("read_canvas", { case: caseName }),
  writeCanvas: (caseName: string, canvas: any) => invoke<void>("write_canvas", { case: caseName, canvas }),
  readSession: (caseName: string) => invoke<any>("read_session", { case: caseName }),
  writeSession: (caseName: string, session: any) => invoke<void>("write_session", { case: caseName, session }),
  saveCaseMeta: (meta: CaseMeta) => invoke<void>("save_case_meta", { meta }),
  syncIndex: () => invoke<SyncStats>("sync_index"),
  search: (query: string, filter: string, limit?: number) =>
    invoke<Hit[]>("search", { query, filter, limit }),
  noteCodeBlocks: (path: string) => invoke<{ heading: string; code: string; line: number }[]>("note_code_blocks", { path }),
  readCaseDoc: <T,>(caseName: string, name: string) => invoke<T>("read_case_doc", { case: caseName, name }),
  writeCaseDoc: (caseName: string, name: string, value: unknown) =>
    invoke<void>("write_case_doc", { case: caseName, name, value }),
  loadRules: () => invoke<RuleSet>("load_rules"),
  serviceMap: () => invoke<ServiceEntry[]>("service_map"),
  loadFindingLibrary: () => invoke<FindingLibrary>("load_finding_library"),
  exportReport: (caseName: string, markdown: string, outDir: string, formats: string[], name: string) =>
    invoke<{ markdown: string; pdf?: string; html?: string; docx?: string }>("export_report", {
      case: caseName,
      markdown,
      outDir,
      formats,
      name,
    }),
  exportData: (outDir: string, name: string, content: string) =>
    invoke<string>("export_data", { outDir, name, content }),
  environment: () => invoke<{ pandoc: boolean; vaultExists: boolean; casesExists: boolean }>("environment"),
  importScan: (path: string) => invoke<ScanHost[]>("import_scan", { path }),
  snapshotCase: (caseName: string) => invoke<Snapshot>("snapshot_case", { case: caseName }),
  listSnapshots: (caseName: string) => invoke<Snapshot[]>("list_snapshots", { case: caseName }),
  exportCase: (caseName: string, destDir: string) => invoke<string>("export_case", { case: caseName, destDir }),
  exportAll: (destDir: string) => invoke<string>("export_all", { destDir }),
  referenceSources: () => invoke<ReferenceSource[]>("reference_sources"),
  syncReference: (id: string) => invoke<number>("sync_reference", { id }),
  removeReference: (id: string) => invoke<void>("remove_reference", { id }),
  readReference: (path: string) => invoke<string>("read_reference", { path }),
}
