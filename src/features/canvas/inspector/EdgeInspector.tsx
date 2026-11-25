import { useTranslation } from "react-i18next"
import { Trash2 } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { Select } from "../../../lib/Select"
import {
  EDGE_KINDS,
  EDGE_ROUTINGS,
  EDGE_STYLES,
  TUNNEL_DIRECTIONS,
  TUNNEL_TOOLS,
  type EdgeData,
} from "../edges"
import { FlagInput, TextInput } from "./inputs"

const DEFAULT_ROUTING = "default"

export default function EdgeInspector({ id }: { id: string }) {
  const { t } = useTranslation()
  const { edges, updateEdge, deleteSelected } = useCanvas()
  const edge = edges.find((candidate) => candidate.id === id)
  if (!edge) return null
  const data = edge.data ?? {}
  const update = (patch: Partial<EdgeData>) => updateEdge(id, patch)
  return (
    <>
      <div className="insp-head">
        <strong>{t("inspector.connection")}</strong>
        <button className="icon-btn" onClick={deleteSelected}>
          <Trash2 size={14} />
        </button>
      </div>
      <TextInput label={t("inspector.label")} value={data.label ?? ""} onChange={(label) => update({ label })} />
      <div className="row">
        <div className="field">
          <label>{t("inspector.kind")}</label>
          <Select value={data.kind ?? "network"} options={EDGE_KINDS} onChange={(kind) => update({ kind })} />
        </div>
        <div className="field">
          <label>{t("inspector.style")}</label>
          <Select value={data.style ?? "solid"} options={EDGE_STYLES} onChange={(style) => update({ style })} />
        </div>
      </div>
      <div className="field">
        <label>{t("inspector.routing")}</label>
        <Select
          value={data.routing}
          options={EDGE_ROUTINGS}
          emptyLabel={DEFAULT_ROUTING}
          onChange={(routing) => update({ routing })}
          onClear={() => update({ routing: undefined })}
        />
      </div>
      <TextInput label={t("inspector.color")} value={data.color ?? ""} onChange={(color) => update({ color })} />
      {data.kind === "tunnel" && <TunnelFields data={data} update={update} />}
    </>
  )
}

function TunnelFields({ data, update }: { data: EdgeData; update: (patch: Partial<EdgeData>) => void }) {
  const { t } = useTranslation()
  return (
    <>
      <div className="row">
        <div className="field">
          <label>{t("inspector.tool")}</label>
          <Select value={data.tool ?? "ssh"} options={TUNNEL_TOOLS} onChange={(tool) => update({ tool })} />
        </div>
        <div className="field">
          <label>{t("inspector.direction")}</label>
          <Select value={data.tunnelKind ?? "local"} options={TUNNEL_DIRECTIONS} onChange={(tunnelKind) => update({ tunnelKind })} />
        </div>
      </div>
      <TextInput label={t("inspector.listen")} value={data.listen ?? ""} onChange={(listen) => update({ listen })} mono />
      <TextInput label={t("inspector.dest")} value={data.dest ?? ""} onChange={(dest) => update({ dest })} mono />
      <FlagInput label={t("inspector.active")} value={!!data.active} onChange={(active) => update({ active })} />
    </>
  )
}
