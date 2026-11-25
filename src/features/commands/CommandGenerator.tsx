import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../store/app";
import { useCanvas } from "../../store/canvas";
import { contextFrom } from "../../lib/templateContext";
import { isMachineNode } from "../canvas/nodeData";
import { useActivity } from "../../store/activity";
import { Rule } from "../../lib/api";
import { render, evalWhen, Context } from "../../lib/template";
import { Copy, ExternalLink, GitBranch, Search, FileDown } from "lucide-react";
import { insertIntoNote } from "../payloads/PayloadGenerator";
import { useIntel } from "../../store/intel";
import { ToastFn } from "../shell/Toast";
import { usePersistentState } from "../../lib/usePersistentState";

function rolesPresent(rule: Rule, ctx: Context): string[] {
  return rule.roles.filter((r) => {
    const node = (ctx.roles as Record<string, { ip?: string } | undefined>)[r]
    return !node || !node.ip
  })
}

export default function CommandGenerator({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const { rules, settings, current, openTab, activeTab, tabs } = useApp()
  const activeIsNote = tabs.find((t) => t.id === activeTab)?.kind === "note"
  const { nodes, addNode, setGraph, edges } = useCanvas()
  const { creds } = useIntel()
  const [cat, setCat] = useState("all")
  const [query, setQuery] = usePersistentState("rs.commands.filter", "")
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
    onToast(t("commands.copied"))
  }

  const logUse = (rule: Rule) => {
    const text = t("intel.activity.ranCommand", { title: rule.title })
    const { entries, add } = useActivity.getState()
    if (entries[0]?.kind === "command" && entries[0]?.text === text) return
    add(text, "command")
  }

  const credHandles = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const c of creds) {
      const k = c.username?.trim()
      if (!k || seen.has(k.toLowerCase())) continue
      seen.add(k.toLowerCase())
      out.push(k)
    }
    return out
  }, [creds])

  const openSource = (source: string) => {
    if (!source) return
    const path = source.split("#")[0] ?? source
    openTab({ id: path, kind: "note", title: path.split("/").pop() ?? path, path })
  }

  const drawTunnel = (rule: Rule, ctx: Context) => {
    if (!rule.tunnel) return
    const roleNode = (role: string) => nodes.filter(isMachineNode).find((n) => n.data.role === role)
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
      onToast(t("commands.tunnelDrawn", { from: from.data.label, to: to.data.label }))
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
      onToast(t("commands.tunnelFallback"))
    }
  }

  return (
    <div className="commands-view">
      <div className="cat-list">
        <div className="cat-search">
          <Search size={13} />
          <input placeholder={t("commands.filter")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className={`cat ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>
          <span>{t("commands.all")}</span>
          <span className="tag">{all.length}</span>
        </div>
        {categories.map(([c, n]) => (
          <div key={c} className={`cat ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>
            <span>{c}</span>
            <span className="tag">{n}</span>
          </div>
        ))}
        {credHandles.length > 0 && (
          <div className="cred-tokens">
            <div className="cred-tokens-head">{t("commands.credTokens")}</div>
            {credHandles.map((h) => (
              <button
                key={h}
                className="cred-token"
                title={t("commands.credTokenHint")}
                onClick={() => copy(`{{cred.${h}.secret}}`)}
              >
                {`cred.${h}`}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="panel u-flex-1">
        {!current && <div className="hint">{t("commands.noCaseHint")}</div>}
        {rules?.errors.map((e, i) => (
          <div key={i} className="pill warn block">
            {e}
          </div>
        ))}
        {filtered.map((rule) => {
          const ins = { ...rule.inputs, ...(overrides[rule.id] ?? {}) }
          const ctx = contextFrom(nodes, ins, vars, settingsVars, creds)
          const whenOk = evalWhen(rule.when, ctx)
          const missingRoles = rolesPresent(rule, ctx)
          const disabled = !whenOk
          return (
            <div key={rule.id} className={`rule-card ${disabled ? "disabled" : ""}`}>
              <div className="rule-head">
                <span className="ring" style={{ background: disabled ? "var(--muted)" : "var(--ok)" }} />
                <span className="title">{rule.title}</span>
                <span className="tag">{rule.category}</span>
                {rule.origin === "user" && <span className="tag user">{t("commands.yours")}</span>}
                <span className="spacer" />
                {rule.source && (
                  <span className="src-link" onClick={() => openSource(rule.source)}>
                    <ExternalLink size={11} /> {t("commands.source")}
                  </span>
                )}
              </div>
              <div className="rule-body">
                {rule.description && <div className="hint">{rule.description}</div>}
                {!whenOk && rule.when && <div className="pill warn">{t("commands.needs", { when: rule.when })}</div>}
                {missingRoles.length > 0 && (
                  <div className="hint">
                    {t("commands.assignRole")} <strong>{missingRoles.join(", ")}</strong>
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
                      <button className="icon-btn cmd-copy" onClick={() => copy(r.text)}>
                        <Copy size={12} />
                      </button>
                    </div>
                  )
                })}
                <div className="cmd-actions">
                  <button onClick={() => copy(rule.steps.map((s) => render(s.cmd, ctx).text).join("\n"))}>
                    <Copy size={12} /> {t("commands.copyAll")}
                  </button>
                  {activeIsNote && (
                    <button
                      onClick={() => {
                        const body = rule.steps.map((s) => render(s.cmd, ctx).text).join("\n")
                        insertIntoNote(`### ${rule.title}\n\n\`\`\`\n${body}\n\`\`\`\n`)
                        onToast(t("commands.inserted"))
                        logUse(rule)
                      }}
                    >
                      <FileDown size={12} /> {t("commands.insert")}
                    </button>
                  )}
                  {rule.tunnel && (
                    <button onClick={() => drawTunnel(rule, ctx)}>
                      <GitBranch size={12} /> {t("commands.drawTunnel")}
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