export const ROLES = ["attacker", "pivot", "pivot2", "target", "dc"] as const
export type Role = (typeof ROLES)[number]

export interface CredVars {
  user?: string
  secret?: string
  pass?: string
  hash?: string
  ntlm?: string
  lm?: string
  domain?: string
  type?: string
  [k: string]: string | undefined
}

export type RoleVars = Record<string, string>

export interface Context {
  inputs: Record<string, string>
  roles: Partial<Record<Role, RoleVars>>
  vars: Record<string, string>
  settings: { lhost?: string; lport?: string; [k: string]: string | undefined }
  creds?: Record<string, CredVars>
}

export interface Rendered {
  text: string
  missing: string[]
}

const TOKEN = /\{\{\s*([^}]+?)\s*\}\}/g

function isRole(name: string): name is Role {
  return ROLES.some((r) => r === name)
}

function specialDefault(raw: string, ctx: Context): string | undefined {
  if (raw === "$LHOST") return ctx.settings.lhost
  if (raw === "$LPORT") return ctx.settings.lport
  if (raw.startsWith("$")) return ctx.settings[raw.slice(1).toLowerCase()]
  return raw
}

const CRED_PREFIX = "cred."
const CRED_FIELDS = ["user", "secret", "pass", "hash", "ntlm", "lm", "domain", "type"]
const DEFAULT_CRED_FIELD = "secret"

function filled(value: string | undefined): string | undefined {
  return value === "" ? undefined : value
}

// The handle may itself contain dots (e.g. svc.sql), so only a known last segment is a field
function credLookup(name: string, ctx: Context): string | undefined {
  const rest = name.slice(CRED_PREFIX.length)
  const dot = rest.lastIndexOf(".")
  const last = rest.slice(dot + 1).toLowerCase()
  const named = dot >= 0 && CRED_FIELDS.includes(last)
  const handle = named ? rest.slice(0, dot) : rest
  return filled(ctx.creds?.[handle.toLowerCase()]?.[named ? last : DEFAULT_CRED_FIELD])
}

function lookup(name: string, ctx: Context): string | undefined {
  if (name.startsWith(CRED_PREFIX)) return credLookup(name, ctx)
  if (name.includes(".")) {
    const [role, field] = name.split(".")
    return role && field && isRole(role) ? filled(ctx.roles[role]?.[field]) : undefined
  }
  if (isRole(name)) return ctx.roles[name]?.ip
  if (name in ctx.inputs && ctx.inputs[name] !== "") return ctx.inputs[name]
  if (name in ctx.vars && ctx.vars[name] !== "") return ctx.vars[name]
  if (name === "LHOST") return ctx.settings.lhost
  if (name === "LPORT") return ctx.settings.lport
  const low = name.toLowerCase()
  if (low in ctx.settings && ctx.settings[low]) return ctx.settings[low]
  return undefined
}

function toUtf16LeB64(s: string): string {
  const buf = new Uint8Array(s.length * 2)
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    buf[i * 2] = c & 0xff
    buf[i * 2 + 1] = c >> 8
  }
  let bin = ""
  buf.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin)
}

function b64(s: string): string {
  return btoa(unescape(encodeURIComponent(s)))
}

function applyFilter(value: string, filter: string): string {
  const name = filter.split(":")[0]?.trim() ?? ""
  switch (name) {
    case "upper":
      return value.toUpperCase()
    case "lower":
      return value.toLowerCase()
    case "b64":
      return b64(value)
    case "urlencode":
      return encodeURIComponent(value)
    case "pwsh_b64":
      return toUtf16LeB64(value)
    default:
      return value
  }
}

export type Encoding = "raw" | "b64" | "url" | "doubleurl" | "pwsh_b64" | "hex"

export function encode(value: string, kind: Encoding): string {
  switch (kind) {
    case "b64":
      return b64(value)
    case "url":
      return encodeURIComponent(value)
    case "doubleurl":
      return encodeURIComponent(encodeURIComponent(value))
    case "pwsh_b64":
      return toUtf16LeB64(value)
    case "hex":
      return Array.from(new TextEncoder().encode(value))
        .map((b) => `\\x${b.toString(16).padStart(2, "0")}`)
        .join("")
    default:
      return value
  }
}

export function render(template: string, ctx: Context): Rendered {
  const missing: string[] = []
  const text = template.replace(TOKEN, (_m, expr: string) => {
    const parts = expr.split("|").map((p: string) => p.trim())
    const name = parts[0] ?? ""
    let value = lookup(name, ctx)
    for (const f of parts.slice(1)) {
      if (f.startsWith("default:") && value === undefined) {
        value = specialDefault(f.slice("default:".length).trim(), ctx)
      }
    }
    if (value === undefined) {
      if (!missing.includes(name)) missing.push(name)
      return `<${name}>`
    }
    for (const f of parts.slice(1)) {
      if (!f.startsWith("default:")) value = applyFilter(value, f)
    }
    return value
  })
  return { text, missing }
}

function resolveOperand(token: string, ctx: Context): string {
  const t = token.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1)
  }
  if (t.includes(".") || isRole(t) || t in ctx.inputs) {
    return (lookup(t, ctx) ?? "").toLowerCase()
  }
  return t.toLowerCase()
}

function evalComparison(expr: string, ctx: Context): boolean {
  const neq = expr.split("!=")
  if (neq.length === 2) return resolveOperand(neq[0] ?? "", ctx) !== resolveOperand(neq[1] ?? "", ctx)
  const eq = expr.split("==")
  if (eq.length === 2) return resolveOperand(eq[0] ?? "", ctx) === resolveOperand(eq[1] ?? "", ctx)
  return (lookup(expr.trim(), ctx) ?? "") !== ""
}

export function evalWhen(expr: string, ctx: Context): boolean {
  const cond = expr.trim()
  if (!cond) return true
  return cond
    .split("||")
    .some((or) => or.split("&&").every((and) => evalComparison(and.trim(), ctx)))
}
