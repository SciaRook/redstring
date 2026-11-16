import { describe, it, expect } from "vitest"
import { bootStatus } from "./boot"

describe("bootStatus", () => {
  it("is null once ready", () => {
    expect(bootStatus({ phase: "ready" })).toBeNull()
  })

  it("maps a loading step to its i18n key", () => {
    expect(bootStatus({ phase: "loading", step: "workspace" })).toEqual({ key: "boot.workspace" })
    expect(bootStatus({ phase: "loading", step: "cases" })).toEqual({ key: "boot.cases" })
  })

  it("carries the case name when opening a case", () => {
    expect(bootStatus({ phase: "loading", step: "openingCase", caseName: "acme-internal" })).toEqual({
      key: "boot.openingCase",
      name: "acme-internal",
    })
  })

  it("maps an error to the error key", () => {
    expect(bootStatus({ phase: "error", message: "nope" })).toEqual({ key: "boot.error" })
  })
})
