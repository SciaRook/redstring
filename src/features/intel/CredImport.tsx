import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { mergeCredentials } from "../../store/intel"
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { CREDENTIALS } from "../../lib/caseData/docs"
import { parseCreds, parsePotfile, correlatePotfile } from "./credParser"

export function CredImport({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const [text, setText] = useState("")
  const parsed = useMemo(() => parseCreds(text), [text])
  const pot = useMemo(() => parsePotfile(text), [text])
  const cracks = useMemo(() => correlatePotfile(pot, [...creds, ...parsed]), [pot, creds, parsed])
  const total = parsed.length + cracks.length

  const apply = () => {
    mergeCredentials([...parsed, ...cracks])
    onClose()
  }

  return (
    <div className="field">
      <textarea
        rows={5}
        className="mono"
        autoFocus
        placeholder={t("intel.creds.importPlaceholder")}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row">
        <span className="hint">
          {t("intel.creds.importFound", { count: parsed.length })}
          {cracks.length > 0 && ` · ${t("intel.creds.importCracked", { count: cracks.length })}`}
          {pot.length > 0 && cracks.length === 0 && ` · ${t("intel.creds.importNoMatch")}`}
        </span>
        <span className="spacer" />
        <button onClick={onClose}>{t("common.cancel")}</button>
        <button className="primary" disabled={total === 0} onClick={apply}>
          {t("intel.creds.importAdd", { count: total })}
        </button>
      </div>
    </div>
  )
}
