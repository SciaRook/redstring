import { describe, it, expect } from "vitest"
import en from "../../locales/en/translation.json"
import { MACHINE_TYPES } from "./nodeTypes"
import { CORE_ROLE_VARS } from "../../lib/templateContext"
import { filledFields, flagValue, linesValue, machineFields, shownOnCanvas, textValue, withFieldValue } from "./nodeFields"

type FieldText = { label?: string; hint?: string; chip?: string }
const MAX_CANVAS_FIELDS = 2
const fieldTexts: Record<string, Record<string, FieldText> | undefined> = en.canvas.fields

describe("field schema", () => {
  it("gives each field of a type its own key", () => {
    for (const type of MACHINE_TYPES) {
      const keys = machineFields(type).map((field) => field.key)
      expect(new Set(keys).size).toBe(keys.length)
    }
  })

  it("offers at least two options on every choice", () => {
    for (const type of MACHINE_TYPES) {
      for (const field of machineFields(type)) {
        if (field.input === "choice") expect(field.options.length).toBeGreaterThan(1)
      }
    }
  })

  it("has a label for every field and an example for every typed one", () => {
    for (const type of MACHINE_TYPES) {
      for (const field of machineFields(type)) {
        const text = fieldTexts[type]?.[field.key]
        expect(text?.label, `${type}.${field.key}`).toBeTruthy()
        const typed = field.input === "text" || field.input === "lines" || field.input === "secret"
        expect(!!text?.hint, `${type}.${field.key} hint`).toBe(typed)
        expect(!!text?.chip, `${type}.${field.key} chip`).toBe(field.input === "flag")
      }
    }
  })

  it("never names a field like a core command token", () => {
    const core: readonly string[] = CORE_ROLE_VARS
    for (const type of MACHINE_TYPES) {
      for (const field of machineFields(type)) expect(core, `${type}.${field.key}`).not.toContain(field.key)
    }
  })

  it("keeps the canvas to a few plain values per node", () => {
    for (const type of MACHINE_TYPES) {
      const shown = machineFields(type).filter(shownOnCanvas)
      expect(shown.length, type).toBeLessThanOrEqual(MAX_CANVAS_FIELDS)
      for (const field of shown) expect(field.input === "text" || field.input === "choice").toBe(true)
    }
  })
})

describe("field values", () => {
  it("reads a value only when it has the expected shape", () => {
    expect(textValue("web01")).toBe("web01")
    expect(textValue(["a"])).toBe("")
    expect(linesValue(["a", "b"])).toEqual(["a", "b"])
    expect(linesValue("a")).toEqual([])
    expect(flagValue(true)).toBe(true)
    expect(flagValue("true")).toBe(false)
    expect(textValue(undefined)).toBe("")
  })

  it("stores filled values and drops cleared ones", () => {
    const filled = withFieldValue(undefined, "sid", "S-1-5-21")
    expect(filled).toEqual({ sid: "S-1-5-21" })
    const flagged = withFieldValue(filled, "disabled", true)
    expect(flagged).toEqual({ sid: "S-1-5-21", disabled: true })
    expect(withFieldValue(flagged, "disabled", false)).toEqual({ sid: "S-1-5-21" })
    expect(withFieldValue(flagged, "sid", "")).toEqual({ disabled: true })
    expect(withFieldValue({ groups: ["a"] }, "groups", [""])).toEqual({})
  })

  it("lists only filled values, in schema order, without blank lines", () => {
    const filled = filledFields("user", { disabled: false, groups: ["Domain Admins", " "], sid: "S-1-5-21", upn: "  " })
    expect(filled.map(({ field, value }) => [field.key, value])).toEqual([
      ["sid", "S-1-5-21"],
      ["groups", ["Domain Admins"]],
    ])
  })

  it("keeps blank lines while the user is still typing a list", () => {
    expect(withFieldValue(undefined, "groups", ["Domain Admins", ""])).toEqual({ groups: ["Domain Admins", ""] })
  })
})
