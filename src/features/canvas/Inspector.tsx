import { useState } from "react"
import { useCanvas, nodeToVars } from "../../store/canvas"
import { useApp } from "../../store/app"
import { useActivity } from "../../store/activity"
import { useTranslation } from "react-i18next"
import {
  HOST_STATUSES,
  isHostNode,
  isMachineData,
  type CanvasNode,
  type HostStatus,
  type MachineData,
  type MachinePatch,
  type NodeData,
  type Port,
} from "./nodeData"
import { OPERATING_SYSTEMS, machineTypeDef, parseOperatingSystem, type MachineSection } from "./nodeTypes"
import type { EdgeData, EdgeKind, EdgeRouting, EdgeStyle } from "./edges"
import { ROLES, render, Context } from "../../lib/template"
import { Trash2, Copy, Eye, EyeOff } from "lucide-react"

const MILESTONE_STATUSES: HostStatus[] = ["user", "root"]

function NextSteps({ id, data }: { id: string; data: MachineData }) {
  const { t } = useTranslation()
  const { rules, serviceMap, settings } = useApp()
  const { updateMachine } = useCanvas()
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
    <div className="field next-steps">
      <label className="next-steps-label">{t("inspector.nextSteps")} · {entries.map((e) => e.label).join(", ")}</label>
      {checklist.map((item) => (
        <label key={item} className="check-item">
          <input
            type="checkbox"
            checked={!!checked[item]}
            onChange={(e) => updateMachine(id, { checklist: { ...checked, [item]: e.target.checked } })}
          />
          <span style={{ textDecoration: checked[item] ? "line-through" : "none", color: checked[item] ? "var(--text-2)" : "var(--text)" }}>
            {item}
          </span>
        </label>
      ))}
      {ruleList.map((r) => {
        const cmd = render(r.steps[0]?.cmd ?? "", ctx).text
        return (
          <div key={r.id} className="cmd-line">
            <span className="step-label">{r.title}</span>
            {cmd}
            <button className="icon-btn cmd-copy" onClick={() => navigator.clipboard.writeText(cmd)}>
              <Copy size={11} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

function portsToText(ports: Port[]): string {
  return ports.map((p) => (p.service ? `${p.port}:${p.service}` : p.port)).join(", ")
}

function parsePorts(s: string): Port[] {
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [port = "", service = ""] = x.split(":")
      return { port: port.trim(), service: service.trim() }
    })
}

function PortsField({ nodeId, value, onCommit }: { nodeId: string; value: Port[]; onCommit: (ports: Port[]) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(() => portsToText(value))
  const [prevNode, setPrevNode] = useState(nodeId)
  if (nodeId !== prevNode) {
    setPrevNode(nodeId)
    setDraft(portsToText(value))
  }
  return (
    <div className="field">
      <label>{t("inspector.ports")}</label>
      <input
        className="mono"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value)
          onCommit(parsePorts(e.target.value))
        }}
      />
    </div>
  )
}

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

// Mask password-style fields by default
function Secret({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  const [reveal, setReveal] = useState(false)
  return (
    <div className="field">
      <label>{label}</label>
      <div className="insp-secret">
        <input
          className="mono"
          type={reveal ? "text" : "password"}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          title={reveal ? t("inspector.hideSecret") : t("inspector.revealSecret")}
          aria-pressed={reveal}
          onClick={() => setReveal((r) => !r)}
        >
          {reveal ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      </div>
    </div>
  )
}

function parseStatus(value: string): HostStatus | undefined {
  return HOST_STATUSES.find((status) => status === value)
}

// Each kind shows only the sections that applies to it
function MachineSections({ id, data }: { id: string; data: MachineData }) {
  const { t } = useTranslation()
  const { updateMachine } = useCanvas()
  const addActivity = useActivity((s) => s.add)
  const update = (patch: MachinePatch) => updateMachine(id, patch)
  const sections = machineTypeDef(data.type).sections
  const has = (section: MachineSection) => sections.includes(section)
  const setStatus = (next: HostStatus) => {
    update({ status: next })
    if (next !== data.status && MILESTONE_STATUSES.includes(next)) {
      addActivity(t("intel.activity.auto.access", { host: data.label || data.ip || id, status: next }), "access")
    }
  }
  return (
    <>
      {has("address") && (
        <>
          <Text label={t("inspector.ip")} value={data.ip} onChange={(ip) => update({ ip })} mono />
          <Text label={t("inspector.hostname")} value={data.hostname} onChange={(hostname) => update({ hostname })} mono />
        </>
      )}
      {(has("system") || has("progress")) && (
        <div className="row">
          {has("system") && (
            <div className="field">
              <label>{t("inspector.os")}</label>
              <select value={data.os ?? ""} onChange={(e) => update({ os: parseOperatingSystem(e.target.value) })}>
                <option value="">-</option>
                {OPERATING_SYSTEMS.map((os) => (
                  <option key={os} value={os}>
                    {os}
                  </option>
                ))}
              </select>
            </div>
          )}
          {has("progress") && (
            <div className="field">
              <label>{t("inspector.status")}</label>
              <StatusSelect value={data.status} onChange={setStatus} />
            </div>
          )}
        </div>
      )}
      {has("role") && (
        <div className="field">
          <label>{t("inspector.role")}</label>
          <select value={data.role ?? ""} onChange={(e) => update({ role: ROLES.find((role) => role === e.target.value) })}>
            <option value="">{t("inspector.none")}</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>
      )}
      {has("domain") && <Text label={t("inspector.domain")} value={data.domain} onChange={(domain) => update({ domain })} mono />}
      {has("credentials") && (
        <>
          <Text label={t("inspector.user")} value={data.user} onChange={(user) => update({ user })} mono />
          <Secret label={t("inspector.password")} value={data.pass} onChange={(pass) => update({ pass })} />
          <Text label={t("inspector.ntHash")} value={data.hash} onChange={(hash) => update({ hash })} mono />
        </>
      )}
      {has("ports") && (
        <>
          <PortsField nodeId={id} value={data.ports ?? []} onCommit={(ports) => update({ ports })} />
          <NextSteps id={id} data={data} />
        </>
      )}
    </>
  )
}

function StatusSelect({ value, onChange, placeholder }: { value: HostStatus | ""; onChange: (status: HostStatus) => void; placeholder?: string }) {
  const { t } = useTranslation()
  return (
    <select
      value={value}
      onChange={(e) => {
        const next = parseStatus(e.target.value)
        if (next) onChange(next)
      }}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {HOST_STATUSES.map((status) => (
        <option key={status} value={status}>
          {t(`canvas.status.${status}`)}
        </option>
      ))}
    </select>
  )
}

function NodeInspector({ id, data }: { id: string; data: NodeData }) {
  const { t } = useTranslation()
  const { updateNode, updateText, deleteSelected } = useCanvas()
  const canNote = isMachineData(data) || data.type === "image"
  return (
    <>
      <div className="insp-head">
        <strong>{t(`canvas.nodeTypes.${data.type}`)}</strong>
        <button className="icon-btn" onClick={deleteSelected}>
          <Trash2 size={14} />
        </button>
      </div>
      <Text label={t("inspector.label")} value={data.label} onChange={(label) => updateNode(id, { label })} />
      {(data.type === "note" || data.type === "command") && (
        <div className="field">
          <textarea rows={5} className="mono" value={data.text} onChange={(e) => updateText(id, e.target.value)} />
        </div>
      )}
      {isMachineData(data) && <MachineSections id={id} data={data} />}
      <Text label={t("inspector.color")} value={data.color} onChange={(color) => updateNode(id, { color })} />
      {canNote && (
        <div className="field">
          <label>{t("inspector.note")}</label>
          <textarea rows={4} value={data.note ?? ""} onChange={(e) => updateNode(id, { note: e.target.value })} />
          <label className="field field-inline">
            <input
              type="checkbox"
              checked={!!data.noteShown}
              onChange={(e) => updateNode(id, { noteShown: e.target.checked })}
            />
            <span>{t("inspector.showNote")}</span>
          </label>
        </div>
      )}
    </>
  )
}

function EdgeInspector({ id }: { id: string }) {
  const { t } = useTranslation()
  const { edges, updateEdge, deleteSelected } = useCanvas()
  const edge = edges.find((e) => e.id === id)
  if (!edge) return null
  const d = edge.data ?? {}
  const up = (patch: Partial<EdgeData>) => updateEdge(id, patch)
  const isTunnel = d.kind === "tunnel"
  return (
    <>
      <div className="insp-head">
        <strong>{t("inspector.connection")}</strong>
        <button className="icon-btn" onClick={deleteSelected}>
          <Trash2 size={14} />
        </button>
      </div>
      <Text label={t("inspector.label")} value={d.label} onChange={(v) => up({ label: v })} />
      <div className="row">
        <div className="field">
          <label>{t("inspector.kind")}</label>
          <select value={d.kind ?? "network"} onChange={(e) => up ({ kind: e.target.value as EdgeKind })}>
            <option value="network">network</option>
            <option value="pivot">pivot</option>
            <option value="tunnel">tunnel</option>
          </select>
        </div>
        <div className="field">
          <label>{t("inspector.style")}</label>
          <select value={d.style ?? "solid"} onChange={(e) => up({ style: e.target.value as EdgeStyle })}>
            <option value="solid">solid</option>
            <option value="dashed">dashed</option>
            <option value="dotted">dotted</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label>{t("inspector.routing")}</label>
        <select value={d.routing ?? ""} onChange={(e) => up({ routing: (e.target.value || undefined) as EdgeRouting | undefined })}>
          <option value="">default</option>
          <option value="curved">curved</option>
          <option value="straight">straight</option>
          <option value="bent">bent</option>
          <option value="microchip">microchip</option>
        </select>
      </div>
      <Text label={t("inspector.color")} value={d.color} onChange={(v) => up({ color: v })} />
      {isTunnel && (
        <>
          <div className="row">
            <div className="field">
              <label>{t("inspector.tool")}</label>
              <select value={d.tool ?? "ssh"} onChange={(e) => up({ tool: e.target.value })}>
                {["ssh", "chisel", "ligolo-ng", "socat", "plink", "netsh", "sshuttle"].map((t2) => (
                  <option key={t2} value={t2}>
                    {t2}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t("inspector.direction")}</label>
              <select value={d.tunnelKind ?? "local"} onChange={(e) => up({ tunnelKind: e.target.value })}>
                {["local", "remote", "dynamic", "remote-dynamic", "reverse-dynamic"].map((t2) => (
                  <option key={t2} value={t2}>
                    {t2}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Text label={t("inspector.listen")} value={d.listen} onChange={(v) => up({ listen: v })} mono />
          <Text label={t("inspector.dest")} value={d.dest} onChange={(v) => up({ dest: v })} mono />
          <label className="field field-inline">
            <input type="checkbox" checked={!!d.active} onChange={(e) => up({ active: e.target.checked })} />
            <span>{t("inspector.active")}</span>
          </label>
        </>
      )}
    </>
  )
}

function BulkInspector({ nodes }: { nodes: CanvasNode[] }) {
  const { t } = useTranslation()
  const { updateSelectedNodes, setSelectedStatus, deleteSelectedNodes } = useCanvas()
  const addActivity = useActivity((s) => s.add)
  const hostCount = nodes.filter(isHostNode).length

  const setStatus = (next: HostStatus) => {
    if (MILESTONE_STATUSES.includes(next)) {
      for (const n of nodes) {
        if (isHostNode(n) && n.data.status !== next) {
          addActivity(t("intel.activity.auto.access", { host: n.data.label || n.data.ip || n.id, status: next }), "access")
        }
      }
    }
    setSelectedStatus(next)
  }

  return (
    <>
      <div className="insp-head">
        <strong>{t("inspector.bulk.title", { count: nodes.length })}</strong>
        <button className="icon-btn" onClick={deleteSelectedNodes} title={t("inspector.bulk.delete")}>
          <Trash2 size={14} />
        </button>
      </div>
      <div className="field">
        <label>{t("inspector.bulk.setStatus")}</label>
        <StatusSelect value="" onChange={setStatus} placeholder={t("inspector.bulk.choose")} />
      </div>
      <div className="field">
        <label>{t("inspector.bulk.setColor")}</label>
        <input type="color" onChange={(e) => updateSelectedNodes({ color: e.target.value })} />
      </div>
      <div className="hint">{t("inspector.bulk.hint", { count: nodes.length, hosts: hostCount })}</div>
    </>
  )
}

export default function Inspector() {
  const { t } = useTranslation()
  const { selected, selectedEdge, nodes } = useCanvas()
  const selectedNodes = nodes.filter((n) => n.selected)
  if (selectedNodes.length > 1) {
    return (
      <div className="inspector">
        <BulkInspector nodes={selectedNodes} />
      </div>
    )
  }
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
        <div className="hint">{t("inspector.empty")}</div>
      )}
    </div>
  )
}
