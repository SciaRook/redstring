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

interface Section {
  id: string,
  title: string,
  body: string,
  on: boolean
}

const BOILER = (author: string, id: string, date: string): Section[] => [
  {
    id: "intro",
    title: "Introduction",
    on: true,
    body: `The ${id} Exam penetration test report contains all efforts that were conducted in order to pass the exam. This report will be graded from a standpoint of correctness and fullness to all aspects of the test.`,
  },
  {
    id: "objective",
    title: "Objective",
    on: true,
    body: `The objective of this assessment is to perform an internal penetration test against the exam network. The student is tasked with following a methodical approach to enumerate and exploit the provided targets, documenting each step and capturing proof.`,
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
    body: `_Author: ${author} · Date: ${date}_\n\nSummarize the overall result, the number of machines compromised, and the key findings here.`,
  },
  {
    id: "recommendations",
    title: "Recommendations",
    on: true,
    body: `Patch the identified vulnerabilities, enforce least privilege, and apply strong password policies across all hosts.`,
  }
]

export default function ReportBuilder({ onToast }: { onToast: (m: string) => void }) {
  const { current, settings, nameIndex, env } = useApp()
  const { nodes } = useCanvas()
  const { creds, findings } = useIntel()
  const { entries } = useActivity()
  const [sections, setSections] = useState<Section[]>([])
  const [active, setActive] = useState("")
  const [outDir, setOutDir] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!current || !settings) return
    const date = new Date().toLocaleDateString("en-GB")
    const boiler = BOILER(settings.author || settings.oscpId, settings.oscpId, date)
    setOutDir(`${storageBase(settings.vaultRoot, settings.dataDir)}/${current.dir}/report`)
    const targets = current.notes.filter((n) => n.name !== "00-overview")
    Promise.all(
      targets.map(async (n) => {
        const body = await api.readNote(n.path)
        const stripped = body.replace(/^#\s+.*\n/, "")
        return { id: `t-${n.name}`, title: `Target: ${n.name}`, body: stripped, on: true } as Section
      })
    ).then((targetSections) => {
      const auto: Section[] = [
        { id: "auto-hosts", title: "Host Summary", on: true, body: "{{hosts}}" },
        { id: "auto-findings", title: "Findings Summary", on: true, body: "{{findings}}" },
      ]
      const appendix: Section[] = [
        { id: "auto-creds", title: "Appendix: Credentials", on: true, body: "{{creds}}" },
        { id: "auto-activity", title: "Appendix: Activity Log", on: false, body: "{{activity}}" },
        { id: "cleanup", title: "House Cleaning", on: true, body: "All uploaded tools and artifacts were removed from the targets after testing." },
      ]
      setSections([...boiler.slice(0, 4), ...auto, ...boiler.slice(4), ...targetSections, ...appendix])
      setActive(boiler[0].id)
    })
  }, [current?.meta.name, settings?.oscpId])

  const expand = (body: string) =>
    body
      .replace("{{hosts}}", hostTable(nodes))
      .replace("{{findings}}", findingsTable(findings))
      .replace("{{creds}}", credsAppendix(creds))
      .replace("{{activity}}", activityMarkdown(entries))

  const markdown = useMemo(() => {
    if (!current || !settings) return ""
    const date = new Date().toLocaleDateString("en-GB")
    const fm = frontMatter(`${settings.oscpId} Exam Report`, settings.author || settings.oscpId, date)
    const body = sections
      .filter((s) => s.on)
      .map((s) => `## ${s.title}\n\n${expand(s.body)}\n`)
      .join("\n")
    return fm + numberFigures(body)
  }, [sections, current, settings, nodes, creds, findings, entries])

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
    if (!current || !settings) return
    setBusy(true)
    try {
      const name = `OSCP-${settings.oscpId}-Exam-Report.pdf`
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
