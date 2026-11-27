import type { ComponentType, ReactNode } from "react";
import {
  LayoutDashboard, Network, Terminal, Skull, KeyRound, FileText,
  ClipboardList, Unlock, MemoryStick, History, Target, Package,
  ListChecks
} from "lucide-react";
import { getMethodology, surfaceFor } from "./methodologies";
import { VIEW_META, type TabKind } from "./viewKinds";
import Dashboard from "../features/dashboard/Dashboard";
import GenericDashboard from "../features/dashboard/GenericDashboard";
import NetworkCanvas from "../features/canvas/NetworkCanvas";
import CommandGenerator from "../features/commands/CommandGenerator";
import PayloadGenerator from "../features/payloads/PayloadGenerator";
import CrackingView from "../features/cracking/CrackingView";
import OverflowView from "../features/overflow/OverflowView";
import IntelView from "../features/intel/IntelView";
import ReportBuilder from "../features/report/ReportBuilder";
import EngagementPanel from "../features/engagement/EngagementPanel";
import ForensicsTimeline from "../features/forensics/ForensicsTimeline";
import ObjectivesBoard from "../features/redteam/ObjectivesBoard";
import EvidenceRegister from "../features/forensics/EvidenceRegister";
import ChecklistView from "../features/checklist/ChecklistView";
import NoteEditor from "../features/editor/NoteEditor";
import ReferenceViewer from "../features/search/ReferenceViewer";
import Inspector from "../features/canvas/inspector/Inspector";
import { ToastFn } from "../features/shell/Toast";

type IconType = ComponentType<{ size?: number | string }>

export interface ViewContext {
  path?: string
  onToast: ToastFn
  methodologyKind: string
}

export interface ViewDef {
  kind: TabKind
  titleKey: string
  icon: IconType
  rail: boolean
  needsPath: boolean
  render: (ctx: ViewContext) => ReactNode
  inspector?: () => ReactNode
}

const ICONS: Record<TabKind, IconType> = {
  dashboard: LayoutDashboard,
  canvas: Network,
  commands: Terminal,
  payloads: Skull,
  cracking: Unlock,
  overflow: MemoryStick,
  intel: KeyRound,
  report: FileText,
  engagement: ClipboardList,
  timeline: History,
  objectives: Target,
  custody: Package,
  checklist: ListChecks,
  note: FileText,
  reference: FileText,
}

const RENDER: Record<TabKind, (ctx: ViewContext) => ReactNode> = {
  dashboard: (c) => (getMethodology(c.methodologyKind).dashboard === "points" ? <Dashboard /> : <GenericDashboard />),
  canvas: () => <NetworkCanvas />,
  commands: (c) => <CommandGenerator onToast={c.onToast} />,
  payloads: (c) => <PayloadGenerator onToast={c.onToast} />,
  cracking: (c) => <CrackingView onToast={c.onToast} />,
  overflow: (c) => <OverflowView onToast={c.onToast} />,
  intel: (c) => <IntelView onToast={c.onToast} />,
  report: (c) => <ReportBuilder onToast={c.onToast} />,
  engagement: () => <EngagementPanel />,
  timeline: () => <ForensicsTimeline />,
  objectives: () => <ObjectivesBoard />,
  custody: () => <EvidenceRegister />,
  checklist: () => <ChecklistView />,
  note: (c) => <NoteEditor key={c.path} path={c.path ?? ""} onToast={c.onToast} />,
  reference: (c) => <ReferenceViewer key={c.path} path={c.path ?? ""} />,
}

const INSPECTORS: Partial<Record<TabKind, () => ReactNode>> = {
  canvas: () => <Inspector />,
}

export const VIEWS: ViewDef[] = (Object.keys(VIEW_META) as TabKind[]).map((kind) => ({
  kind,
  titleKey: VIEW_META[kind].titleKey,
  icon: ICONS[kind],
  rail: VIEW_META[kind].rail,
  needsPath: !!VIEW_META[kind].needsPath,
  render: RENDER[kind],
  inspector: INSPECTORS[kind],
}))

const BY_KIND = Object.fromEntries(VIEWS.map((v) => [v.kind, v])) as Record<string, ViewDef>

export function getView(kind: string): ViewDef | undefined {
  return BY_KIND[kind]
}

export const RAIL_VIEWS = VIEWS.filter((v) => v.rail)

export function methodologySurface(kind: string): ViewDef[] {
  return surfaceFor(kind)
    .map((k) => BY_KIND[k])
    .filter((v): v is ViewDef => !!v)
}
