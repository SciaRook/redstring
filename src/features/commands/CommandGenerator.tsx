import { Fragment, useMemo, useState } from "react";
import { useApp } from "../../store/app";
import { useCanvas, contextFrom } from "../../store/canvas";
import { Rule } from "../../lib/api";
import { render, evalWhen, Context } from "../../lib/template";
import { Copy, ExternalLink, GitBranch, Search, FileDown } from "lucide-react";
import { insertIntoNote } from "../payloads/PayloadGenerator";

function rolesPresent(rule: Rule, ctx: Context): string[] {
  return rule.roles.filter((r) => {
    const node = (ctx.roles as Record<string, { ip?: string } | undefined>)[r]
    return !node || !node.ip
  })
}

export default function CommandGenerator({ onToast }: { onToast: (m: string) => void }) {
  const { rules, settings, current, openTab, activeTab, tabs } = useApp()
  const activeIsNote = tabs.find((t) => t.id === activeTab)?.kind === "note"
  const { nodes, addNode, setGraph, edges } = useCanvas()
  const [cat, setCat] = useState("all")
  const [query, setQuery] = useState("")
  const [overrides, setOverrides] = useState<Record<string, Record<string, string>>>({})

  const all = rules?.rules ?? []
  const categories = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of all) m.set(r.category, (m.get(r.category) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [all])

  const vars = current?.meta.vars ?? {}
  const settingsVars = { lhost: settings?.lhost, lport: settings?.lport }

  const filtered = all.filter((r) => {
    if (cat !== "all" && r.category !== cat) return false
    if (!query) return true
    const q = query.toLowerCase()
    return (
      r.title.toLowerCase().includes(q) ||
      r.id.includes(q) ||
      r.steps.some((s) => s.cmd.toLowerCase().includes(q)) ||
      r.tags.some((t) => t.includes(q))
    )
  })

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text)
    onToast("Copied to clipboard")
  }

  const openSource = (source: string) => {
    if (!source) return
    const path = source.split("#")[0]
    openTab({ id: path, kind: "note", title: path.split("/").pop() ?? path, path })
  }

  const drawTunnel = (rule: Rule, ctx: Context) => {
    if (!rule.tunnel) return
    const roleNode = (role: string) => nodes.find((n) => n.data.role === role)
    const from = roleNode(rule.tunnel.from)
    const to = roleNode(rule.tunnel.to)
    const listen = render(rule.tunnel.listen, ctx).text
    const dest = render(rule.tunnel.dest, ctx).text
    if (from && to) {
      setGraph(
        nodes,
        [
          ...edges,
          {
            id: `t${Date.now().toString(36)}`,
            source: from.id,
            target: to.id,
            data: {
              kind: "tunnel",
              style: "dashed",
              tool: rule.tunnel.tool,
              tunnelKind: rule.tunnel.kind,
              listen,
              dest,
              active: true,
              label: rule.title,
            },
          },
        ],
        true
      )
      onToast(`Tunnel drawn: ${from.data.label} → ${to.data.label}`)
    } else {
      addNode({
        id: `c${Date.now().toString(36)}`,
        type: "command",
        position: { x: 80 + Math.random() * 120, y: 80 + Math.random() * 120 },
        data: {
          label: rule.title,
          type: "command",
          text: `${rule.tunnel.tool} ${rule.tunnel.kind}\n${listen} → ${dest}`,
        },
      })
      onToast("Assign roles on canvas nodes to link the tunnel. Added a command note instead.")
    }
  }

  return (
    <div className="commands-view">
      <div className="cat-list">
        <div className="field" style={{ marginBottom: "0.571rem" }}>
          <div style={{ position: "relative" }}>
            <Search size={13} style={{ position: "absolute", left: "0.571rem", top: "0.571rem", color: "var(--text-dim)" }} />
            <input
              style={{ paddingLeft: "1.857rem", width: "100%" }}
              placeholder="Filter commands"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div className={`cat ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>
          <span>All</span>
          <span className="tag">{all.length}</span>
        </div>
        {categories.map(([c, n]) => (
          <div key={c} className={`cat ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>
            <span>{c}</span>
            <span className="tag">{n}</span>
          </div>
        ))}
      </div>
      <div className="panel" style={{ flex: 1 }}>
        {!current && <div className="hint">Open a case and assign roles to canvas nodes to fill target and pivot variables.</div>}
        {rules?.errors.map((e, i) => (
          <div key={i} className="pill warn" style={{ display: "block", marginBottom: "0.429rem" }}>
            {e}
          </div>
        ))}
        {filtered.map((rule) => {
          const ins = { ...rule.inputs, ...(overrides[rule.id] ?? {}) }
          const ctx = contextFrom(nodes, ins, vars, settingsVars)
          const whenOk = evalWhen(rule.when, ctx)
          const missingRoles = rolesPresent(rule, ctx)
          const disabled = !whenOk
          return (
            <div key={rule.id} className={`rule-card ${disabled ? "disabled" : ""}`}>
              <div className="rule-head">
                <span className="ring" style={{ background: disabled ? "var(--muted)" : "var(--ok)" }} />
                <span className="title">{rule.title}</span>
                <span className="tag">{rule.category}</span>
                {rule.origin === "user" && <span className="tag user">yours</span>}
                <span className="spacer" />
                {rule.source && (
                  <span className="src-link" onClick={() => openSource(rule.source)}>
                    <ExternalLink size={11} /> source
                  </span>
                )}
              </div>
              <div className="rule-body">
                {rule.description && <div className="hint">{rule.description}</div>}
                {!whenOk && rule.when && <div className="pill warn">needs {rule.when}</div>}
                {missingRoles.length > 0 && (
                  <div className="hint">
                    Assign a canvas node to role: <strong>{missingRoles.join(", ")}</strong>
                  </div>
                )}
                {Object.keys(rule.inputs).length > 0 && (
                  <div className="input-grid">
                    {Object.entries(rule.inputs).map(([k]) => (
                      <Fragment key={k}>
                        <label>{k}</label>
                        <input 
                          className="mono"
                          value={ins[k] ?? ""}
                          onChange={(e) =>
                            setOverrides((o) => ({ ...o, [rule.id]: { ...(o[rule.id] ?? {}), [k]: e.target.value } }))
                          }
                        />
                      </Fragment>
                    ))}
                  </div>
                )}
                {rule.steps.map((step, i) => {
                  const r = render(step.cmd, ctx)
                  return (
                    <div key={i} className="cmd-line">
                      {(step.label || step.on) && (
                        <span className="step-label">
                          {step.on}
                          {step.label ? ` . ${step.label}` : ""}
                        </span>
                      )}
                      <span className={r.missing.length ? "cmd-missing" : ""}>{r.text}</span>
                      <button
                        className="icon-btn"
                        style={{ position: "absolute", top: "0.429rem", right: "0.429rem", padding: "0.143rem 0.357rem" }}
                        onClick={() => copy(r.text)}
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  )
                })}
                <div className="row" style={{ flex: "none" }}>
                  <button
                    style={{ flex: "none" }}
                    onClick={() => copy(rule.steps.map((s) => render(s.cmd, ctx).text).join("\n"))}
                  >
                    <Copy size={12} /> Copy all
                  </button>
                  {activeIsNote && (
                    <button
                      style={{ flex: "none" }}
                      onClick={() => {
                        const body = rule.steps.map((s) => render(s.cmd, ctx).text).join("\n")
                        insertIntoNote(`### ${rule.title}\n\n\`\`\`\n${body}\n\`\`\`\n`)
                        onToast("Inserted into note")
                      }}
                    >
                      <FileDown size={12} /> Insert
                    </button>
                  )}
                  {rule.tunnel && (
                    <button style={{ flex: "none" }} onClick={() => drawTunnel(rule, ctx)}>
                      <GitBranch size={12} /> Draw tunnel
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
