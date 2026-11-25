import { describe, it, expect } from "vitest"
import { errorMessage } from "./errors"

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
