import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Copy } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { useApp } from "../../../store/app"
import { useCaseDoc } from "../../../lib/caseData/caseDoc"
import { CREDENTIALS } from "../../../lib/caseData/docs"
import { render, type Context } from "../../../lib/template"
import { nodeToVars } from "../../../lib/templateContext"
import { primaryCredential } from "../../intel/types"
import type { MachineData, Port } from "../nodeData"

function portsToText(ports: Port[]): string {
  return ports.map((port) => (port.service ? `${port.port}:${port.service}` : port.port)).join(", ")
}

function parsePorts(text: string): Port[] {
  return text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [port = "", service = ""] = entry.split(":")
      return { port: port.trim(), service: service.trim() }
    })
}

export default function PortsSection({ id, data }: { id: string; data: MachineData }) {
  const { updateMachine } = useCanvas()
  return (
    <>
      <PortsField nodeId={id} value={data.ports ?? []} onCommit={(ports) => updateMachine(id, { ports })} />
      <NextSteps id={id} data={data} />
    </>
  )
}

function PortsField({ nodeId, value, onCommit }: { nodeId: string; value: Port[]; onCommit: (ports: Port[]) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(() => portsToText(value))
  const [draftNode, setDraftNode] = useState(nodeId)
  if (nodeId !== draftNode) {
    setDraftNode(nodeId)
    setDraft(portsToText(value))
  }
  return (
    <div className="field">
      <label>{t("inspector.ports")}</label>
      <input
        className="mono"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value)
          onCommit(parsePorts(event.target.value))
        }}
      />
    </div>
  )
}

function NextSteps({ id, data }: { id: string; data: MachineData }) {
  const { t } = useTranslation()
  const { rules, serviceMap, settings } = useApp()
  const { updateMachine } = useCanvas()
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const ports = data.ports ?? []
  const entries = serviceMap.filter((entry) =>
    ports.some((port) => port.port === entry.port || (entry.service && port.service.toLowerCase().includes(entry.service)))
  )
  if (entries.length === 0) return null

  const context: Context = {
    inputs: {},
    roles: { target: nodeToVars(data, primaryCredential(id, data.primaryCredentialId, creds)) },
    vars: {},
    settings: { lhost: settings?.lhost, lport: settings?.lport },
  }
  const ruleIds = new Set(entries.flatMap((entry) => entry.rules))
  const suggestedRules = (rules?.rules ?? []).filter((rule) => ruleIds.has(rule.id))
  const checklist = [...new Set(entries.flatMap((entry) => entry.checklist))]
  const checked = data.checklist ?? {}

  return (
    <div className="field next-steps">
      <label className="next-steps-label">
        {t("inspector.nextSteps")} · {entries.map((entry) => entry.label).join(", ")}
      </label>
      {checklist.map((item) => (
        <label key={item} className="check-item">
          <input
            type="checkbox"
            checked={!!checked[item]}
            onChange={(event) => updateMachine(id, { checklist: { ...checked, [item]: event.target.checked } })}
          />
          <span style={{ textDecoration: checked[item] ? "line-through" : "none", color: checked[item] ? "var(--text-2)" : "var(--text)" }}>
            {item}
          </span>
        </label>
      ))}
      {suggestedRules.map((rule) => {
        const command = render(rule.steps[0]?.cmd ?? "", context).text
        return (
          <div key={rule.id} className="cmd-line">
            <span className="step-label">{rule.title}</span>
            {command}
            <button className="icon-btn cmd-copy" onClick={() => navigator.clipboard.writeText(command)}>
              <Copy size={11} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
