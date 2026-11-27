import { describe, it, expect } from "vitest"
import { errorMessage, unwrap } from "./errors"

describe("errorMessage", () => {
  it("reads a command's own error", () => {
    expect(errorMessage({ kind: "Invalid", message: "findings.json is damaged" })).toBe("findings.json is damaged")
  })

  it("passes on Tauri's plain string errors", () => {
    expect(errorMessage("command read_creds not found")).toBe("command read_creds not found")
  })

  it("reads a JavaScript error", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom")
  })
})

describe("unwrap", () => {
  it("returns a successful command's data", () => {
    expect(unwrap({ status: "ok", data: 3 })).toBe(3)
  })

  it("throws a failed command's message", () => {
    expect(() => unwrap({ status: "error", error: { kind: "NotFound", message: "no such case" } })).toThrow("no such case")
  })
})
