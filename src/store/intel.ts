import { create } from "zustand";
import { api } from "../lib/api";
import { Credential, Finding, Severity, SEVERITIES, newId } from "../features/intel/types";
import { ImportedFinding } from "../lib/api";

interface IntelStore {
  caseName: string
  creds: Credential[]
  findings: Finding[]
  load: (caseName: string) => Promise<void>
  setCreds: (creds: Credential[]) => void
  addCredential: (credential: Credential) => void
  setWorksOn: (credentialId: string, nodeId: string, works: boolean) => void
  setFindings: (findings: Finding[]) =>  void
  mergeFindings: (imported: ImportedFinding[]) => number
  mergeCreds: (parsed: Omit<Credential, "id">[]) => number
}

let credTimer: number | undefined
let findTimer: number | undefined

export const useIntel = create<IntelStore>((set, get) => ({
  caseName: "",
  creds: [],
  findings: [],

  load: async (caseName) => {
    // Claim the new case and clear data before awaiting
    // Edits during the read never route to the previous case and its data is never shown here.
    set({ caseName, creds: [], findings: [] })
    const [creds, findings] = await Promise.all([
      api.readCaseDoc<Credential[]>(caseName, "creds.json"),
      api.readCaseDoc<Finding[]>(caseName, "findings.json"),
    ])
    if (get().caseName !== caseName) return
    set({ creds: creds ?? [], findings: findings ?? [] })
  },

  setCreds: (creds) => {
    set({ creds })
    const { caseName } = get()
    if (!caseName) return
    if (credTimer) window.clearTimeout(credTimer)
    credTimer = window.setTimeout(() => void api.writeCaseDoc(caseName, "creds.json", creds), 500)
  },

  addCredential: (credential) => get().setCreds([credential, ...get().creds]),

  setWorksOn: (credentialId, nodeId, works) => {
    const update = (worksOn: string[]) => (works ? [...new Set([...worksOn, nodeId])] : worksOn.filter((id) => id !== nodeId))
    get().setCreds(get().creds.map((c) => (c.id === credentialId ? { ...c, worksOn: update(c.worksOn) } : c)))
  },

  setFindings: (findings) => {
    set({ findings })
    const { caseName } = get()
    if (!caseName) return
    if (findTimer) window.clearTimeout(findTimer)
    findTimer = window.setTimeout(() => void api.writeCaseDoc(caseName, "findings.json", findings), 500)
  },

  mergeFindings: (imported) => {
    const { findings } = get()
    const seen = new Set(findings.map((f) => `${f.title}\u0000${f.host ?? ""}`))
    const fresh: Finding[] = []
    for (const im of imported) {
      const key = `${im.title}\u0000${im.host}`
      if (!im.title || seen.has(key)) continue
      seen.add(key)
      fresh.push({
        id: newId("f"),
        title: im.title,
        severity: toSeverity(im.severity),
        status: "open",
        description: im.description,
        host: im.host || undefined,
        cve: im.cve || undefined,
        cvss: im.cvss || undefined,
        references: im.references.length ? im.references : undefined,
      })
    }
    if (fresh.length) get().setFindings([...fresh, ...findings])
    return fresh.length
  },

  mergeCreds: (parsed) => {
    const { creds } = get()
    const seen = new Set(creds.map((c) => `${c.username}\u0000${c.secret}`))
    const fresh: Credential[] = []
    for (const p of parsed) {
      if (!p.username && !p.secret) continue
      const key = `${p.username}\u0000${p.secret}`
      if (seen.has(key)) continue
      seen.add(key)
      fresh.push({ ...p, id: newId("c") })
    }
    if (fresh.length) get().setCreds([...fresh, ...creds])
    return fresh.length
  },
}))

function toSeverity(s: string): Severity {
  return SEVERITIES.find((sev) => sev === s) ?? "info"
}
