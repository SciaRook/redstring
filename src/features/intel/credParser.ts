import { Credential, HashFormat, splitNtlm } from "./types"

export type ParsedCred = Omit<Credential, "id">

// secretsdump NTLM line: [DOMAIN\]user:rid:lmhash:nthash:::  (anything after the ::: varies, ignore it)
const SECRETSDUMP = /^([^:]+):\d+:([0-9a-f]{32}):([0-9a-f]{32}):::/i
// A bare hash on the left of a pair means it is a potfile line, not user:password. Leave it for later.
const LOOKS_LIKE_HASH = /^[0-9a-f]{16,}$/i
// Kerberos key rows from secretsdump. Skip rather than store as a bogus "password".
const KERBEROS_KEY = /^(aes256|aes128|des)-/i

function splitUser(userpart: string): { domain: string; username: string } {
  const m = userpart.match(/^(.*?)[\\/](.*)$/)
  if (m) return { domain: (m[1] ?? "").trim(), username: (m[2] ?? "").trim() }
  return { domain: "", username: userpart.trim() }
}

function base(
  username: string,
  secret: string,
  type: ParsedCred["type"],
  domain: string,
  hashFormat?: HashFormat
): ParsedCred {
  return {
    username,
    secret,
    type,
    domain,
    source: "",
    worksOn: [],
    notes: "",
    capturedVia: "import",
    ...(hashFormat ? { hashFormat } : {}),
  }
}

function hashCred(line: string): ParsedCred | null {
  const m = line.match(SECRETSDUMP)
  if (!m) return null
  const { domain, username } = splitUser(m[1] ?? "")
  if (!username) return null
  return base(username, (m[3] ?? "").toLowerCase(), "hash", domain, "ntlm")
}

function pairCred(line: string): ParsedCred | null {
  const idx = line.indexOf(":")
  if (idx <= 0) return null
  const left = line.slice(0, idx).trim()
  const right = line.slice(idx + 1).trim() // first colon splits, a colon in the password is kept
  if (!right || KERBEROS_KEY.test(right)) return null
  const { domain, username } = splitUser(left)
  if (!username || LOOKS_LIKE_HASH.test(username)) return null
  return base(username, right, "password", domain)
}

export function parseCreds(text: string): ParsedCred[] {
  const out: ParsedCred[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const cred = hashCred(line) ?? pairCred(line)
    if (cred) out.push(cred)
  }
  return out
}

export interface PotLine {
  hash: string
  plain: string
}

// hashcat potfile line: nthash:plaintext (NTLM, -m 1000). Non-hex left side is a dump line, not a potfile line.
export function parsePotfile(text: string): PotLine[] {
  const out: PotLine[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const idx = line.indexOf(":")
    if (idx <= 0) continue
    const hash = line.slice(0, idx).trim().toLowerCase()
    const plain = line.slice(idx + 1)
    if (!LOOKS_LIKE_HASH.test(hash) || !plain) continue
    out.push({ hash, plain })
  }
  return out
}

// For each captured hash whose NT value is in the potfile, produce a cracked-password credential.
// `existing` is already-saved creds and/or ones being imported in the same paste (the latter have no id yet).
export function correlatePotfile(pot: PotLine[], existing: ReadonlyArray<ParsedCred & { id?: string }>): ParsedCred[] {
  if (pot.length === 0) return []
  const plainByHash = new Map(pot.map((p) => [p.hash, p.plain]))
  const out: ParsedCred[] = []
  for (const c of existing) {
    if (c.type !== "hash") continue
    const nt = (splitNtlm(c.secret).ntlm ?? c.secret).toLowerCase()
    const plain = plainByHash.get(nt)
    if (plain === undefined) continue
    out.push({
      username: c.username,
      secret: plain,
      type: "password",
      domain: c.domain,
      source: c.source,
      worksOn: c.worksOn,
      notes: "",
      crackedFrom: c.id,
      capturedVia: "cracked",
    })
  }
  return out
}
