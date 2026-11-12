import { useEffect, useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog"
import { openPath } from "@tauri-apps/plugin-opener";
import { api } from "../../lib/api";
import { useApp, resolveImage, resolveNote, storageBase } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { useIntel } from "../../store/intel";
import { useActivity, activityMarkdown } from "../../store/activity";
import { renderMarkdown } from "../../lib/markdown";
import { hostTable, findingsTable, credsAppendix, numberFigures, frontMatter } from "./assemble";
import { getReportPack, Section, ReportContext } from "./packs";
import { getMethodology } from "../../lib/methodologies";
import { formatDate } from "../../lib/format";

export default function ReportBuilder({ onToast }: { onToast: (m: string) => void }) {
  const { current, settings, nameIndex, env } = useApp()
  const { nodes } = useCanvas()
  const { creds, findings } = useIntel()
  const { entries } = useActivity()
  const [sections, setSections] = useState<Section[]>([])
  const [active, setActive] = useState("")
  const [outDir, setOutDir] = useState("")
  const [busy, setBusy] = useState(false)
  const pack = useMemo(() => (current ? getReportPack(current.meta.kind) : null), [current?.meta.kind])
  const ctx = useMemo<ReportContext | null>(() => {
    if (!current || !settings) return null
    const eng = current.meta.engagement
    const id = getMethodology(current.meta.kind).id === "oscp"
      ? (eng?.profileId || settings.oscpId)
      : (eng?.client || current.meta.name)
    return { author: settings.author || settings.oscpId, id, date: formatDate(new Date()) }
  }, [current?.meta.name, current?.meta.kind, current?.meta.engagement?.profileId, current?.meta.engagement?.client, settings?.oscpId, settings?.author])

  useEffect(() => {
    if (!current || !settings || !pack || !ctx) return
    setOutDir(`${storageBase(settings.vaultRoot, settings.dataDir)}/${current.dir}/report`)
    const targets = current.notes.filter((n) => n.name !== "00-overview")
    Promise.all(
      targets.map(async (n) => {
        const body = await api.readNote(n.path)
        const stripped = body.replace(/^#\s+.*\n/, "")
        return { id: `t-${n.name}`, title: `Target: ${n.name}`, body: stripped, on: true } as Section
      })
    ).then((targetSections) => {
      const lead = pack.lead(ctx)
      const tail = pack.tail(ctx)
      const auto: Section[] = [
        { id: "auto-hosts", title: "Host Summary", on: true, body: "{{hosts}}" },
        { id: "auto-findings", title: "Findings Summary", on: true, body: "{{findings}}" },
      ]
      const appendix: Section[] = [
        { id: "auto-creds", title: "Appendix: Credentials", on: true, body: "{{creds}}" },
        { id: "auto-activity", title: "Appendix: Activity Log", on: false, body: "{{activity}}" },
        { id: "cleanup", title: "House Cleaning", on: true, body: "All uploaded tools and artifacts were removed from the targets after testing." },
      ]
      setSections([...lead, ...auto, ...tail, ...targetSections, ...appendix])
      setActive(lead[0]?.id ?? "")
    })
  }, [current?.meta.name, pack, ctx])

  const expand = (body: string) =>
    body
      .replace("{{hosts}}", hostTable(nodes))
      .replace("{{findings}}", findingsTable(findings))
      .replace("{{creds}}", credsAppendix(creds))
      .replace("{{activity}}", activityMarkdown(entries))

  const markdown = useMemo(() => {
    if (!current || !settings || !pack || !ctx) return ""
    const fm = frontMatter(pack.title(ctx), ctx.author, ctx.date)
    const body = sections
      .filter((s) => s.on)
      .map((s) => `## ${s.title}\n\n${expand(s.body)}\n`)
      .join("\n")
    return fm + numberFigures(body)
  }, [sections, current, settings, nodes, creds, findings, entries, pack, ctx])

  const preview = useMemo(() => {
    if (!settings || !current) return ""
    const visible = markdown.replace(/^---[\s\S]*?---\n/, "")
    return renderMarkdown(visible, {
      vaultRoot: settings.vaultRoot,
      caseDir: current.dir,
      resolveImage: (n) => resolveImage(nameIndex, current.dir, storageBase(settings.vaultRoot, settings.dataDir), n),
      resolveNote: (t) => resolveNote(nameIndex, t),
    })
  }, [markdown, settings, current, nameIndex])

  const move = (i: number, dir: number) => {
    const j = i + dir
    if (j < 0 || j >= sections.length) return
    const next = [...sections]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSections(next)
  }

  const exportReport = async (pdf: boolean) => {
    if (!current || !settings || !pack || !ctx) return
    setBusy(true)
    try {
      const name = pack.filename(ctx)
      const res = await api.exportReport(current.meta.name, markdown, outDir, pdf, name)
      onToast(pdf ? `PDF written: ${res.pdf}` : `Markdown written: ${res.markdown}`)
      void openPath(outDir)
    } catch (e) {
      onToast(String(e))
    }
    setBusy(false)
  }

  if (!current) return <div className="panel">Open a case to build its report.</div>

  const activeSection = sections.find((s) => s.id === active)

  return (
    <div className="report-view">
      <div className="report-cols">
        <div className="sec-list">
          {sections.map((s, i) => (
            <div key={s.id} className={`sec-item ${active === s.id ? "on" : ""}`} onClick={() => setActive(s.id)}>
              <input
                type="checkbox"
                checked={s.on}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setSections(sections.map((x) => (x.id === s.id ? { ...x, on: e.target.checked } : x)))}
                style={{ flex: "none" }}
              />
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
              <button className="icon-btn" style={{ flex: "none", padding: "0 0.286rem" }} onClick={(e) => { e.stopPropagation(); move(i, -1) }}>
                ↑
              </button>
              <button className="icon-btn" style={{ flex: "none", padding: "0 0.286rem" }} onClick={(e) => { e.stopPropagation(); move(i, 1) }}>
                ↓
              </button>
            </div>
          ))}
        </div>
        <div className="main" style={{ flex: 1 }}>
          <div className="toolbar">
            <input
              className="mono"
              style={{ flex: 1 }}
              value={outDir}
              onChange={(e) => setOutDir(e.target.value)}
            />
            <button
              className="icon-btn"
              style={{ flex: "none" }}
              onClick={async () => {
                const d = await open({ directory: true, defaultPath: settings?.vaultRoot })
                if (typeof d === "string") setOutDir(d)
              }}
            >
              Pick
            </button>
            <button style={{ flex: "none" }} disabled={busy} onClick={() => exportReport(false)}>
              Export Markdown
            </button>
            <button
              className="primary"
              style={{ flex: "none" }}
              disabled={busy || !env?.pandoc}
              title={env?.pandoc ? "" : "pandoc not installed"}
              onClick={() => exportReport(true)}
            >
              Export PDF
            </button>
          </div>
          <div className="editor-wrap" style={{ flex: 1}}>
            <div className="cm-host" style={{ padding: 0 }}>
              {activeSection && (
                <textarea
                  style={{ width: "100%", height: "100%", border: "none", borderRadius: 0, resize: "none", padding: "1rem"}}
                  className="mono"
                  value={activeSection.body}
                  onChange={(e) =>
                    setSections(sections.map((x) => (x.id === active ? { ...x, body: e.target.value } : x)))
                  }
                />
              )}
            </div>
            <div className="preview" dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
        </div>
      </div>
    </div>
  )
}
