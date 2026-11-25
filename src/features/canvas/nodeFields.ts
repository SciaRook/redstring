import type { MachineType } from "./nodeTypes"

export type FieldInput =
  | { input: "text"; mono?: boolean }
  | { input: "lines"; mono?: boolean }
  | { input: "choice"; options: readonly string[] }
  | { input: "secret" }
  | { input: "flag" }

export type FieldDef = FieldInput & { key: string }
export type FieldValue = string | string[] | boolean
export type FieldValues = Record<string, FieldValue>

// Core data (address, OS, domain, credentials, ports) can instead be found in the inspector sections
const MACHINE_FIELDS: Record<MachineType, readonly FieldDef[]> = {
  attacker: [],
  generic: [],
  windows: [
    { key: "osVersion", input: "text" },
    { key: "localAdmins", input: "lines", mono: true },
    { key: "smbSigningOff", input: "flag" },
  ],
  linux: [
    { key: "distro", input: "text" },
    { key: "kernel", input: "text", mono: true },
    { key: "sudoRights", input: "lines", mono: true },
    { key: "suidBinaries", input: "lines", mono: true },
  ],
  dc: [
    { key: "netbios", input: "text", mono: true },
    { key: "forest", input: "text", mono: true },
    { key: "functionalLevel", input: "choice", options: ["2003", "2008", "2008 R2", "2012", "2012 R2", "2016", "2025"] },
    { key: "ldapSigningOff", input: "flag" },
  ],
  web: [
    { key: "url", input: "text", mono: true },
    { key: "vhosts", input: "lines", mono: true },
    { key: "stack", input: "text" },
    { key: "cms", input: "text" },
    { key: "waf", input: "flag" },
  ],
  db: [
    { key: "engine", input: "choice", options: ["MSSQL", "MySQL", "MariaDB", "PostgreSQL", "Oracle", "MongoDB", "Redis"] },
    { key: "version", input: "text", mono: true },
    { key: "databases", input: "lines", mono: true },
    { key: "commandExecution", input: "flag" },
  ],
  firewall: [
    { key: "product", input: "text" },
    { key: "managementUrl", input: "text", mono: true },
    { key: "rules", input: "lines", mono: true },
  ],
  router: [
    { key: "model", input: "text" },
    { key: "interfaces", input: "lines", mono: true },
    { key: "routes", input: "lines", mono: true },
    { key: "snmpCommunity", input: "secret" },
  ],
  switch: [
    { key: "model", input: "text" },
    { key: "vlans", input: "lines", mono: true },
    { key: "snmpCommunity", input: "secret" },
  ],
  vpn: [
    { key: "product", input: "text" },
    { key: "protocol", input: "choice", options: ["IPsec", "SSL VPN", "OpenVPN", "WireGuard"] },
    { key: "preSharedKey", input: "secret" },
    { key: "mfaRequired", input: "flag" },
  ],
  proxy: [
    { key: "product", input: "text" },
    { key: "proxyUrl", input: "text", mono: true },
    { key: "authRequired", input: "flag" },
  ],
  cloud: [
    { key: "provider", input: "choice", options: ["AWS", "Azure", "GCP", "Oracle Cloud", "DigitalOcean"] },
    { key: "account", input: "text", mono: true },
    { key: "region", input: "text", mono: true },
    { key: "resourceId", input: "text", mono: true },
    { key: "attachedIdentity", input: "text", mono: true },
  ],
  wifi: [
    { key: "ssid", input: "text" },
    { key: "bssid", input: "text", mono: true },
    { key: "encryption", input: "choice", options: ["Open", "WEP", "WPA2-PSK", "WPA2-Enterprise", "WPA3-SAE"] },
    { key: "channel", input: "text", mono: true },
    { key: "preSharedKey", input: "secret" },
  ],
  fileshare: [
    { key: "protocol", input: "choice", options: ["SMB", "NFS", "FTP", "WebDAV"] },
    { key: "shares", input: "lines", mono: true },
    { key: "anonymous", input: "flag" },
    { key: "writable", input: "flag" },
  ],
  mail: [
    { key: "software", input: "text" },
    { key: "webmailUrl", input: "text", mono: true },
    { key: "openRelay", input: "flag" },
    { key: "userEnumeration", input: "flag" },
  ],
  adcs: [
    { key: "caName", input: "text", mono: true },
    { key: "templates", input: "lines", mono: true },
    { key: "webEnrollment", input: "flag" },
    { key: "subjectAltNameFlag", input: "flag" },
  ],
  user: [
    { key: "sid", input: "text", mono: true },
    { key: "upn", input: "text", mono: true },
    { key: "groups", input: "lines" },
    { key: "spns", input: "lines", mono: true },
    { key: "description", input: "text" },
    { key: "asrepRoastable", input: "flag" },
    { key: "adminCount", input: "flag" },
    { key: "disabled", input: "flag" },
  ],
  container: [
    { key: "image", input: "text", mono: true },
    { key: "runtime", input: "choice", options: ["Docker", "containerd", "CRI-O", "Podman"] },
    { key: "mounts", input: "lines", mono: true },
    { key: "capabilities", input: "lines", mono: true },
    { key: "privileged", input: "flag" },
    { key: "dockerSocket", input: "flag" },
  ],
  k8s: [
    { key: "cluster", input: "text" },
    { key: "apiServer", input: "text", mono: true },
    { key: "version", input: "text", mono: true },
    { key: "namespace", input: "text", mono: true },
    { key: "serviceAccount", input: "text", mono: true },
    { key: "serviceAccountToken", input: "secret" },
    { key: "anonymousAuth", input: "flag" },
    { key: "kubeletExposed", input: "flag" },
  ],
  esxi: [
    { key: "version", input: "text" },
    { key: "vcenter", input: "text", mono: true },
    { key: "datastores", input: "lines", mono: true },
    { key: "virtualMachines", input: "lines" },
    { key: "sshEnabled", input: "flag" },
  ],
}

export function machineFields(type: MachineType): readonly FieldDef[] {
  return MACHINE_FIELDS[type]
}

export function textValue(value: FieldValue | undefined): string {
  return typeof value === "string" ? value : ""
}

export function linesValue(value: FieldValue | undefined): string[] {
  return Array.isArray(value) ? value : []
}

export function flagValue(value: FieldValue | undefined): boolean {
  return value === true
}

// Drop cleared values
export function withFieldValue(values: FieldValues | undefined, key: string, value: FieldValue): FieldValues {
  const next = { ...values }
  const cleared = value === "" || value === false || (Array.isArray(value) && value.every((line) => line === ""))
  if (cleared) delete next[key]
  else next[key] = value
  return next
}
