import { isMachineNode, type CanvasNode, type MachineData } from "../features/canvas/nodeData"
import { filledFields, valueText } from "../features/canvas/nodeFields"
import { splitNtlm, type Credential } from "../features/intel/types"
import type { Context, CredVars, Role, RoleVars } from "./template"

// Type details sit beside the core values
// For example, rules can use {{dc.netbios}} or {{target.url}}
export const CORE_ROLE_VARS = ["ip", "hostname", "user", "pass", "hash", "os", "domain"] as const
const LIST_SEPARATOR = ","

export function nodeToVars(data: MachineData): RoleVars {
  const vars: RoleVars = {}
  for (const { field, value } of filledFields(data.type, data.fields)) vars[field.key] = valueText(value, LIST_SEPARATOR)
  for (const name of CORE_ROLE_VARS) {
    const value = data[name]
    if (value) vars[name] = value
  }
  return vars
}

export function buildRoleMap(nodes: CanvasNode[]): Partial<Record<Role, RoleVars>> {
  const roles: Partial<Record<Role, RoleVars>> = {}
  for (const n of nodes.filter(isMachineNode)) {
    const role = n.data.role
    if (role) roles[role] = nodeToVars(n.data)
  }
  return roles
}

export function buildCredMap(creds: Credential[]): Record<string, CredVars> {
  const map: Record<string, CredVars> = {}
  for (const c of creds) {
    if (!c.username) continue
    const nt = c.type === "hash" ? splitNtlm(c.secret) : {}
    const vars: CredVars = {
      user: c.username,
      secret: c.secret,
      domain: c.domain || undefined,
      type: c.type,
      pass: c.type === "password" ? c.secret : undefined,
      hash: c.type === "hash" ? c.secret : undefined,
      ntlm: nt.ntlm,
      lm: nt.lm,
    }
    const key = c.username.toLowerCase()
    if (!(key in map)) map[key] = vars
    if (c.domain) {
      const dk = `${c.domain.toLowerCase()}\\${key}`
      if (!(dk in map)) map[dk] = vars
    }
  }
  return map
}

export function contextFrom(
  nodes: CanvasNode[],
  inputs: Record<string, string>,
  vars: Record<string, string>,
  settings: { lhost?: string; lport?: string },
  creds: Credential[] = []
): Context {
  return { inputs, roles: buildRoleMap(nodes), vars, settings, creds: buildCredMap(creds) }
}
