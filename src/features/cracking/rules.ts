import { HashFormat } from "../intel/types";

export const PASS_TOKEN = "{{PASS}}"

export function compileRule(pattern: string): string | null {
  const i = pattern.indexOf(PASS_TOKEN)
  if (i === -1) return null
  const prefix = pattern.slice(0, i)
  const suffix = pattern.slice(i + PASS_TOKEN.length)
  const ops: string[] = []
  for (const ch of [...prefix].reverse()) ops.push(`^${ch}`)
  for (const ch of suffix) ops.push(`$${ch}`)
  return ops.length ? ops.join(" ") : ":"
}

export function expand(pattern: string, word: string): string {
  return pattern.split(PASS_TOKEN).join(word)
}

export function compileRuleFile(patterns: string): string {
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of patterns.split("\n")) {
    const rule = compileRule(line.trim())
    if (!line.trim() || rule === null || seen.has(rule)) continue
    seen.add(rule)
    out.push(rule)
  }
  return out.join("\n")
}

export interface Preset {
  label: string
  pattern: string
}

export const PRESETS: Preset[] = [
  { label: "as-is", pattern: PASS_TOKEN },
  { label: "+1", pattern: `${PASS_TOKEN}1` },
  { label: "+123", pattern: `${PASS_TOKEN}123` },
  { label: "+!", pattern: `${PASS_TOKEN}!` },
  { label: "+2024", pattern: `${PASS_TOKEN}2024` },
  { label: "+123!", pattern: `${PASS_TOKEN}123!` },
  { label: "!prefix", pattern: `!${PASS_TOKEN}` },
]

export interface HashcatMode {
  m: string
  label: string
}

export const HASHCAT_MODES: HashcatMode[] = [
  { m: "0", label: "0 · MD5"},
  { m: "100", label: "100 · SHA1"},
  { m: "1400", label: "1400 · SHA-256"},
  { m: "1000", label: "1000 · NTLM"},
  { m: "3000", label: "3000 · LM"},
  { m: "5500", label: "5500 · NetNTLMv1"},
  { m: "5600", label: "5600 · NetNTLMv2"},
  { m: "13100", label: "13100 · Kerberos TGS-REP"},
  { m: "18200", label: "18200 · Kerberos AS-REP"},
  { m: "2100", label: "2100 · DCC2"},
  { m: "3200", label: "3200 · bcrypt"},
]

const FORMAT_MODE: Partial<Record<HashFormat, string>> = {
  md5: "0",
  sha: "1400",
  ntlm: "1000",
  lm: "3000",
  ntlmv2: "5600",
  netntlmv1: "5500",
  netntlmv2: "5600",
  kerberos: "13100",
  dcc2: "2100",
  bcrypt: "3200",
}

export function modeForFormat(f: HashFormat | undefined): string | undefined {
  return f ? FORMAT_MODE[f] : undefined
}
