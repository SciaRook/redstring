import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Plus, X } from "lucide-react"
import { useCanvas } from "../../../store/canvas"
import { addCredential, setWorksOn } from "../../../store/intel"
import { useCaseDoc } from "../../../lib/caseData/caseDoc"
import { CREDENTIALS } from "../../../lib/caseData/docs"
import { Select } from "../../../lib/Select"
import {
  SECRET_TYPES,
  accountLabel,
  linkedCredentials,
  newCredential,
  primaryCredential,
  type Credential,
  type SecretType,
} from "../../intel/types"
import type { MachineData } from "../nodeData"
import { SecretInput, TextInput } from "./inputs"

const MASKED_SECRET = "••••••••"

// Since the vault keeps all credentials now, nodes can only link to them and pick the one its commands use
export default function CredentialsSection({ id, data }: { id: string; data: MachineData }) {
  const { t } = useTranslation()
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const { updateMachine } = useCanvas()
  const linked = linkedCredentials(id, creds)
  const unlinked = creds.filter((credential) => !credential.worksOn.includes(id))
  const primary = primaryCredential(id, data.primaryCredentialId, creds)
  const noUser = t("intel.creds.noUser")
  const optionLabels = new Map(unlinked.map((c) => [c.id, `${accountLabel(c, noUser)} (${c.type})`]))

  const unlink = (credential: Credential) => {
    setWorksOn(credential.id, id, false)
    if (data.primaryCredentialId === credential.id) updateMachine(id, { primaryCredentialId: undefined })
  }

  return (
    <div className="insp-details">
      <div className="insp-details-title">{t("inspector.credentials.title")}</div>
      {linked.length === 0 && <div className="hint">{t("inspector.credentials.none")}</div>}
      {linked.length > 1 && !primary && <div className="hint">{t("inspector.credentials.pickOne")}</div>}
      {linked.map((credential) => (
        <div key={credential.id} className="insp-cred">
          <label className="insp-cred-pick" title={t("inspector.credentials.useInCommands")}>
            <input
              type="radio"
              name={`primary-credential-${id}`}
              checked={primary?.id === credential.id}
              onChange={() => updateMachine(id, { primaryCredentialId: credential.id })}
            />
            <span className="mono" title={accountLabel(credential, noUser)}>{credential.username || noUser}</span>
          </label>
          {credential.secret && <span className="mono insp-cred-secret">{MASKED_SECRET}</span>}
          <span className="tag">{credential.type}</span>
          <button className="icon-btn" title={t("inspector.credentials.unlink")} onClick={() => unlink(credential)}>
            <X size={13} />
          </button>
        </div>
      ))}
      {unlinked.length > 0 && (
        <Select
          value={undefined}
          options={unlinked.map((credential) => credential.id)}
          optionLabel={(credentialId) => optionLabels.get(credentialId) ?? credentialId}
          emptyLabel={t("inspector.credentials.link")}
          onChange={(credentialId) => setWorksOn(credentialId, id, true)}
        />
      )}
      <NewCredential key={id} nodeId={id} domain={data.domain ?? ""} />
    </div>
  )
}

function NewCredential({ nodeId, domain }: { nodeId: string; domain: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [username, setUsername] = useState("")
  const [secret, setSecret] = useState("")
  const [type, setType] = useState<SecretType>("password")

  if (!open) {
    return (
      <button className="insp-cred-new" onClick={() => setOpen(true)}>
        <Plus size={13} /> {t("inspector.credentials.new")}
      </button>
    )
  }

  const add = () => {
    addCredential(newCredential({ username, secret, type, domain, worksOn: [nodeId] }))
    setUsername("")
    setSecret("")
    setOpen(false)
  }

  return (
    <>
      <TextInput label={t("inspector.credentials.user")} value={username} onChange={setUsername} mono />
      <SecretInput label={t("inspector.credentials.secret")} value={secret} onChange={setSecret} />
      <div className="insp-cred">
        <Select value={type} options={SECRET_TYPES} onChange={setType} />
        <span className="spacer" />
        <button onClick={() => setOpen(false)}>{t("common.cancel")}</button>
        <button className="primary" disabled={!username && !secret} onClick={add}>
          {t("common.add")}
        </button>
      </div>
    </>
  )
}
