import { describe, it, expect } from "vitest"
import { render, evalWhen, Context } from "./template"

const base: Context = {
  inputs: { port: "445", lport: "4455" },
  roles: {
    target: { ip: "172.16.50.10", os: "windows", hostname: "WEB01" },
    pivot: { ip: "192.168.50.5", user: "kali", os: "linux" },
    attacker: { ip: "" },
  },
  vars: { domain: "corp.com" },
  settings: { lhost: "192.168.45.200", lport: "4444" },
}

describe("template render", () => {
  it("expands bare role as ip and bare input", () => {
    const r = render("nmap -p{{port}} {{target}}", base)
    expect(r.text).toBe("nmap -p445 172.16.50.10")
    expect(r.missing).toEqual([])
  })

  it("expands role.field", () => {
    expect(render("ssh {{pivot.user}}@{{pivot.ip}}", base).text).toBe("ssh kali@192.168.50.5")
  })

  it("falls back to settings via default", () => {
    const r = render("set LHOST {{attacker.ip|default:$LHOST}}", base)
    expect(r.text).toBe("set LHOST 192.168.45.200")
  })

  it("resolves LHOST and LPORT directly", () => {
    expect(render("{{LHOST}}:{{LPORT}}", base).text).toBe("192.168.45.200:4444")
  })

  it("reports missing with no default", () => {
    const r = render("nxc smb {{target}} -u {{user}} -p {{pass}}", base)
    expect(r.missing).toEqual(["user", "pass"])
    expect(r.text).toContain("<user>")
  })

  it("applies literal default when missing", () => {
    expect(render("{{user|default:guest}}", base).text).toBe("guest")
  })

  it("filters: upper, b64, pwsh_b64", () => {
    expect(render("{{target.os|upper}}", base).text).toBe("WINDOWS")
    expect(render("{{domain|b64}}", base).text).toBe(btoa("corp.com"))
    const enc = render("{{domain|pwsh_b64}}", base).text
    expect(Buffer.from(enc, "base64").toString("utf16le")).toBe("corp.com")
  })

  it("input overrides empty role field via default chain", () => {
    expect(render("-L {{lport}}:{{target.ip}}:{{port}}", base).text).toBe("-L 4455:172.16.50.10:445")
  })
})

describe("evalWhen", () => {
  it("empty is always true", () => {
    expect(evalWhen("", base)).toBe(true)
  })
  it("equality against role field", () => {
    expect(evalWhen("target.os == windows", base)).toBe(true)
    expect(evalWhen("target.os == linux", base)).toBe(false)
    expect(evalWhen("pivot.os != windows", base)).toBe(true)
  })
  it("and / or", () => {
    expect(evalWhen("target.os == windows && pivot.os == linux", base)).toBe(true)
    expect(evalWhen("target.os == linux || pivot.os == linux", base)).toBe(true)
  })
})
