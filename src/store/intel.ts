import type { ImportedFinding } from "../lib/api"
import { changeCaseDoc, loadCaseDoc } from "../lib/caseData/caseDoc"
import { CREDENTIALS, FINDINGS } from "../lib/caseData/docs"
import { Credential, EvidenceItem, Finding, Severity, SEVERITIES, newId } from "../features/intel/types"

export function addCredential(credential: Credential) {
  changeCaseDoc(CREDENTIALS, (creds) => [credential, ...creds])
}

export function updateCredential(id: string, patch: Partial<Credential>) {
  changeCaseDoc(CREDENTIALS, (creds) => creds.map((c) => (c.id === id ? { ...c, ...patch } : c)))
}

export function removeCredential(id: string) {
  changeCaseDoc(CREDENTIALS, (creds) => creds.filter((c) => c.id !== id))
}

export function setWorksOn(credentialId: string, nodeId: string, works: boolean) {
  const update = (worksOn: string[]) => (works ? [...new Set([...worksOn, nodeId])] : worksOn.filter((id) => id !== nodeId))
  changeCaseDoc(CREDENTIALS, (creds) => creds.map((c) => (c.id === credentialId ? { ...c, worksOn: update(c.worksOn) } : c)))
}

// Skips anything already in the vault with the same username and secret
export function mergeCredentials(parsed: Omit<Credential, "id">[]) {
  changeCaseDoc(CREDENTIALS, (creds) => {
    const seen = new Set(creds.map((c) => `${c.username}\u0000${c.secret}`))
    const fresh: Credential[] = []
    for (const p of parsed) {
      if (!p.username && !p.secret) continue
      const key = `${p.username}\u0000${p.secret}`
      if (seen.has(key)) continue
      seen.add(key)
      fresh.push({ ...p, id: newId("c") })
    }
    return fresh.length ? [...fresh, ...creds] : creds
  })
}

export function addFinding(finding: Finding) {
  changeCaseDoc(FINDINGS, (findings) => [finding, ...findings])
}

export function updateFinding(id: string, patch: Partial<Finding>) {
  changeCaseDoc(FINDINGS, (findings) => findings.map((f) => (f.id === id ? { ...f, ...patch } : f)))
}

// Appends to the finding as it is now, since saving the screenshot took a moment
export function addFindingEvidence(id: string, item: EvidenceItem) {
  changeCaseDoc(FINDINGS, (findings) =>
    findings.map((f) => (f.id === id ? { ...f, evidence: [...(f.evidence ?? []), item] } : f))
  )
}

export function removeFinding(id: string) {
  changeCaseDoc(FINDINGS, (findings) => findings.filter((f) => f.id !== id))
}

// Resolves to how many were new, skipping any already recorded on the same host
export async function mergeFindings(imported: ImportedFinding[]): Promise<number> {
  const findings = await loadCaseDoc(FINDINGS)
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
  if (fresh.length) changeCaseDoc(FINDINGS, (current) => [...fresh, ...current])
  return fresh.length
}

function toSeverity(s: string): Severity {
  return SEVERITIES.find((sev) => sev === s) ?? "info"
}
