// A populated example case so a first-time user can explore a real engagement
// (canvas, findings, credentials, notes) instead of a blank workspace
import { api } from "../../lib/api"
import { unwrap } from "../../lib/errors"
import type { CanvasNode } from "../canvas/nodeData"
import type { CanvasEdge } from "../canvas/edges"
import type { Credential, Finding } from "../intel/types"
import { newId } from "../intel/types"

const NAME = "Sample Case Meridian"
const KIND = "htb"
const DESCRIPTION = "Example engagement. Delete it any time."
const TARGETS = ["web01", "DC01"]

function nodes(): CanvasNode[] {
  return [
    {
      id: "sample-attacker",
      type: "host",
      position: { x: 80, y: 200 },
      data: { label: "kali", type: "attacker", status: "unscanned", role: "attacker", ip: "10.10.14.7", os: "linux" },
    },
    {
      id: "sample-web01",
      type: "host",
      position: { x: 440, y: 80 },
      data: {
        label: "web01", type: "linux", role: "target", ip: "10.10.11.5", hostname: "web01", os: "linux",
        status: "foothold",
        ports: [{ port: "22", service: "OpenSSH 8.9" }, { port: "80", service: "nginx 1.18" }],
      },
    },
    {
      id: "sample-dc01",
      type: "host",
      position: { x: 440, y: 320 },
      data: {
        label: "DC01", type: "dc", role: "dc", ip: "10.10.11.10", hostname: "DC01", os: "windows",
        domain: "MERIDIAN.LOCAL", status: "enumerated",
        ports: [
          { port: "88", service: "kerberos" }, { port: "389", service: "ldap" },
          { port: "445", service: "smb" }, { port: "636", service: "ldaps" },
        ],
      },
    },
  ]
}

function edges(): CanvasEdge[] {
  return [
    {
      id: "sample-e1", source: "sample-attacker", target: "sample-web01",
      sourceHandle: "r0", targetHandle: "l0", data: { kind: "network", style: "solid", label: "VPN" },
    },
    {
      id: "sample-e2", source: "sample-web01", target: "sample-dc01",
      sourceHandle: "r0", targetHandle: "l0", data: { kind: "pivot", style: "dashed", label: "SMB" },
    },
  ]
}

function findings(): Finding[] {
  return [
    {
      id: newId("f"), title: "Unauthenticated file upload leads to remote code execution",
      severity: "high", host: "web01", status: "exploited", cwe: "CWE-434",
      description: "The image upload endpoint does not check file type, so a PHP web shell can be uploaded and run, giving command execution as www-data.",
      remediation: "Validate uploads by content, store them outside the web root, and serve them with a non-executable handler.",
    },
    {
      id: newId("f"), title: "Kerberoastable service account with weak password",
      severity: "medium", host: "DC01", status: "open", cwe: "CWE-522",
      description: "A service account exposes a Kerberos ticket that can be requested by any domain user and cracked offline to recover the account password.",
      remediation: "Use a 25+ character managed service account password and remove unused service principal names.",
    },
    {
      id: newId("f"), title: "SMB signing not required",
      severity: "low", host: "DC01", status: "open", cwe: "CWE-300",
      description: "Hosts accept unsigned SMB sessions, allowing relay of captured authentication to other machines.",
      remediation: "Require SMB signing on domain members through Group Policy.",
    },
  ]
}

function creds(): Credential[] {
  return [
    {
      id: newId("c"), username: "svc_web", secret: "Summer2024!", type: "password", domain: "MERIDIAN",
      source: "config.php on web01", worksOn: ["sample-dc01"], notes: "Recovered from a world-readable config file.",
    },
  ]
}

const NOTE_TITLE = "01-recon"
const NOTE_BODY = `# Recon

- Two hosts reachable over the VPN: web01 (Linux) and DC01 (domain controller).
- web01 runs nginx on 80 and OpenSSH on 22.
- Foothold on web01 via an unrestricted file upload, running as www-data.
- Found a service account password in config.php, reused on the domain.

## Next
- Kerberoast from web01 using the recovered account.
- Check SMB signing before attempting a relay.
`

export async function createSampleCase(): Promise<string> {
  unwrap(await api.createCase(NAME, KIND, DESCRIPTION, TARGETS))
  unwrap(await api.writeCanvas(NAME, { nodes: nodes(), edges: edges() }))
  unwrap(await api.writeFindings(NAME, findings()))
  unwrap(await api.writeCreds(NAME, creds()))
  const path = unwrap(await api.addNote(NAME, NOTE_TITLE, false))
  unwrap(await api.writeNote(path, NOTE_BODY))
  return NAME
}
