import { api, CaseData } from "../../lib/api"
import { unwrap } from "../../lib/errors"
import { getReportPack, Section, ReportContext } from "./packs"

const AUTO_SECTIONS: Section[] = [
  { id: "auto-hosts", title: "Host Summary", on: true, body: "{{hosts}}" },
  { id: "auto-host-details", title: "Host Details", on: true, body: "{{host-details}}" },
  { id: "auto-findings", title: "Findings Summary", on: true, body: "{{findings}}" },
  { id: "auto-findings-detail", title: "Findings Detail", on: false, body: "{{findings-detail}}" },
]

const APPENDIX_SECTIONS: Section[] = [
  { id: "auto-creds", title: "Appendix: Credentials", on: true, body: "{{creds}}" },
  { id: "auto-activity", title: "Appendix: Activity Log", on: false, body: "{{activity}}" },
  {
    id: "cleanup",
    title: "House Cleaning",
    on: true,
    body: "All uploaded tools and artifacts were removed from the targets after testing.",
  },
]

async function targetSections(current: CaseData): Promise<Section[]> {
  const targets = current.notes.filter((n) => n.name !== "scratch")
  return Promise.all(
    targets.map(async (n) => {
      const body = unwrap(await api.readNote(n.path))
      const stripped = body.replace(/^#\s+.*\n/, "")
      return { id: `t-${n.name}`, title: `Target: ${n.name}`, body: stripped, on: true } as Section
    })
  )
}

export async function buildDefaultSections(current: CaseData, ctx: ReportContext): Promise<Section[]> {
  const pack = getReportPack(current.meta.kind)
  // A pack can turn the auto host/finding/appendix sections on or off by id
  const applyAuto = (s: Section): Section => ({ ...s, on: pack.auto?.[s.id] ?? s.on })
  const [lead, tail, targets] = [pack.lead(ctx), pack.tail(ctx), await targetSections(current)]
  return [...lead, ...AUTO_SECTIONS.map(applyAuto), ...tail, ...targets, ...APPENDIX_SECTIONS.map(applyAuto)]
}
