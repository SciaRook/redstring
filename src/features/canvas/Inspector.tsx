import { useCanvas, nodeToVars } from "../../store/canvas"
import { useApp } from "../../store/app"
import { HostData, Status, TYPE_LABEL, EdgeKind, EdgeStyle } from "./types"
import { ROLES, render, Context } from "../../lib/template"
import { Trash2, Copy } from "lucide-react"

function NextSteps({ id, data }: { id: string; data: HostData }) {
  const { rules, serviceMap, settings } = useApp()
  const { updateNode } = useCanvas()
  const ports = data.ports ?? []
  if (ports.length === 0) return null

  const entries = serviceMap.filter((e) =>
      ports.some((p) => p.port === e.port || (e.service && p.service.toLowerCase().includes(e.service)))
  )
  if (entries.length === 0) return null

  const ctx: Context = {
    inputs: {},
    roles: { target: nodeToVars(data) },
    vars: {},
    settings: { lhost: settings?.lhost, lport: settings?.lport },
  }
  const ruleIds = [...new Set(entries.flatMap((e) => e.rules))]
  const ruleList = (rules?.rules ?? []).filter((r) => ruleIds.includes(r.id))
  const checklist = [...new Set(entries.flatMap((e) => e.checklist))]
  const checked = data.checklist ?? {}

  return (
    <div className="field" style={{ borderTop: "1px solid var(--line)", paddingTop: "0.714rem" }}>
      <label style={{ color: "var(--accent)", fontWeight: 600 }}>Next steps · {entries.map((e) => e.label).join(", ")}</label>
      {checklist.map((item) => (
        <label key={item} style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", fontSize: "0.893rem", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={!!checked[item]}
            onChange={(e) => updateNode(id, { checklist: { ...checked, [item]: e.target.checked } })}
            style={{ flex: "none", marginTop: "0.143rem" }}
          />
          <span style={{ textDecoration: checked[item] ? "line-through" : "none", color: checked[item] ? "var(--text-dim)" : "var(--text)" }}>
            {item}
          </span>
        </label>
      ))}
      {ruleList.map((r) => {
        const cmd = render(r.steps[0]?.cmd ?? "", ctx).text
        return (
          <div key={r.id} className="cmd-line" style={{ fontSize: "0.821rem" }}>
            <span className="step-label">{r.title}</span>
            {cmd}
            <button
              className="icon-btn"
              style={{ position: "absolute", top: "0.357rem", right: "0.357rem", padding: "1px 0.286rem" }}
              onClick={() => navigator.clipboard.writeText(cmd)}
            >
              <Copy size={11} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

const STATUSES: Status[] = ["unscanned", "enumerated", "foothold", "user", "root"]

function Text({
  label,
  value,
  onChange,
  mono,
}: {
  label: string
  value?: string
  onChange: (v: string) => void
  mono?: boolean
}) {
  return (
    <div className="field">
      <label>{label}</label>
      <input className={mono ? "mono" : ""} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function NodeInspector({ id, data }: { id: string, data: HostData }) {
  const { updateNode, deleteSelected } = useCanvas()
  const up = (patch: Partial<HostData>) => updateNode(id, patch)
  const isHost = !["note", "command", "group"].includes(data.type)
  return (
    <>
      <div className="row" style={{ alignItems: "center" }}>
        <strong>{TYPE_LABEL[data.type]}</strong>
        <button className="icon-btn" onClick={deleteSelected} style={{ flex: "none" }}>
          <Trash2 size={14} />
        </button>
      </div>
      <Text label="Label" value={data.label} onChange={(v) => up({ label: v })} />
      {(data.type === "note" || data.type === "command") && (
        <div className="field">
          <textarea rows={5} className="mono" value={data.text ?? ""} onChange={(e) => up({ text: e.target.value })} />
        </div>
      )}
      {isHost && (
        <>
          <Text label="IP" value={data.ip} onChange={(v) => up({ ip: v })} mono />
          <Text label="Hostname" value={data.hostname} onChange={(v) => up({ hostname: v })} mono />
          <div className="row">
            <div className="field">
              <label>OS</label>
              <select value={data.os ?? ""} onChange={(e) => up({ os: e.target.value })}>
                <option value="">-</option>
                <option value="windows">windows</option>
                <option value="linux">linux</option>
              </select>
            </div>
            <div className="field">
              <label>Status</label>
              <select value={data.status ?? "unscanned"} onChange={(e) => up({ status: e.target.value as Status })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label>Canvas role</label>
            <select value={data.role ?? ""} onChange={(e) => up({ role: e.target.value as HostData["role"] })}>
              <option value="">none</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <Text label="Domain" value={data.domain} onChange={(v) => up({ domain: v })} mono />
          <div className="row">
            <Text label="User" value={data.user} onChange={(v) => up({ user: v })} mono />
            <Text label="Password" value={data.pass} onChange={(v) => up({ pass: v })} mono />
          </div>
          <Text label="NT hash" value={data.hash} onChange={(v) => up({ hash: v })} mono />
          <div className="field">
            <label>Open ports (port:service, comma separated)</label>
            <input 
              className="mono"
              value={(data.ports ?? []).map((p) => (p.service ? `${p.port}:${p.service}` : p.port)).join(", ")}
              onChange={(e) =>
                up({
                  ports: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((s) => {
                      const [port, service = ""] = s.split(":")
                      return { port: port.trim(), service: service.trim() }
                    }),
                })
              }
            />
          </div>
          <NextSteps id={id} data={data} />
        </>
      )}
      <Text label="Color" value={data.color} onChange={(v) => up({ color: v })} />
      <div className="field">
        <label>Note</label>
        <textarea rows={4} value={data.note ?? ""} onChange={(e) => up({ note: e.target.value })} />
      </div>
    </>
  )
}

function EdgeInspector({ id }: { id: string }) {
  const { edges, updateEdge, deleteSelected } = useCanvas()
  const edge = edges.find((e) => e.id === id)
  if (!edge) return null
  const d = edge.data ?? {}
  const up = (patch: Record<string, unknown>) => updateEdge(id, patch)
  const isTunnel = d.kind === "tunnel"
  return (
    <>
      <div className="row" style={{ alignItems: "center" }}>
        <strong>Connection</strong>
        <button className="icon-btn" onClick={deleteSelected} style={{ flex: "none" }}>
          <Trash2 size={14} />
        </button>
      </div>
      <Text label="Label" value={d.label} onChange={(v) => up({ label: v })} />
      <div className="row">
        <div className="field">
          <label>Kind</label>
          <select value={d.kind ?? "network"} onChange={(e) => up ({ kind: e.target.value as EdgeKind })}>
            <option value="network">network</option>
            <option value="pivot">pivot</option>
            <option value="tunnel">tunnel</option>
          </select>
        </div>
        <div className="field">
          <label>Style</label>
          <select value={d.style ?? "solid"} onChange={(e) => up({ style: e.target.value as EdgeStyle })}>
            <option value="solid">solid</option>
            <option value="dashed">dashed</option>
            <option value="dotted">dotted</option>
          </select>
        </div>
      </div>
      <Text label="Color" value={d.color} onChange={(v) => up({ color: v })} />
      {isTunnel && (
        <>
          <div className="row">
            <div className="field">
              <label>Tool</label>
              <select value={d.tool ?? "ssh"} onChange={(e) => up({ tool: e.target.value })}>
                {["ssh", "chisel", "ligolo-ng", "socat", "plink", "netsh", "sshuttle"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Direction</label>
              <select value={d.tunnelKind ?? "local"} onChange={(e) => up({ tunnelKind: e.target.value })}>
                {["local", "remote", "dynamic", "remote-dynamic", "reverse-dynamic"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Text label="Listen" value={d.listen} onChange={(v) => up({ listen: v })} mono />
          <Text label="Dest" value={d.dest} onChange={(v) => up({ dest: v })} mono />
          <label className="field" style={{ flexDirection: "row", gap: "0.571rem", alignItems: "center" }}>
            <input type="checkbox" checked={!!d.active} onChange={(e) => up({ active: e.target.checked })} style={{ flex: "none" }} />
            <span>Active</span>
          </label>
        </>
      )}
    </>
  )
}

export default function Inspector() {
  const { selected, selectedEdge, nodes } = useCanvas()
  if (selectedEdge) {
    return (
      <div className="inspector">
        <EdgeInspector id={selectedEdge} />
      </div>
    )
  }
  const node = nodes.find((n) => n.id === selected)
  return (
    <div className="inspector">
      {node ? (
        <NodeInspector id={node.id} data={node.data} /> 
      ): (
        <div className="hint">Select a node or connection to edit it. Double-click the canvas background to add a host.</div>
      )}
    </div>
  )
}
