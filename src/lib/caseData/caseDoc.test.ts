import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { CaseData } from "../api"
import type { CommandResult } from "../errors"
import { useApp } from "../../store/app"
import { changeCaseDoc, loadCaseDoc } from "./caseDoc"
import { queryClient } from "./client"
import type { CaseDoc } from "./docs"
import { useSaveFailures } from "./saveFailures"

const SAVE_DELAY_MS = 500
const NO_ENGAGEMENT = { client: "", scope: "", rulesOfEngagement: "", start: "", end: "", profileId: "" }

function openCase(name: string) {
  const current: CaseData = {
    meta: { name, kind: "generic", created: "", description: "", engagement: NO_ENGAGEMENT, vars: {} },
    dir: name,
    notes: [],
  }
  useApp.setState({ current })
}

function fakeDoc(onDisk: CommandResult<string[]>) {
  const written: string[][] = []
  let writeResult: CommandResult<null> = { status: "ok", data: null }
  const doc: CaseDoc<string[]> = {
    name: "checklist",
    read: async () => onDisk,
    write: async (_caseName, value) => {
      written.push(value)
      return writeResult
    },
  }
  return { doc, written, failWrites: (message: string) => (writeResult = { status: "error", error: { kind: "Io", message } }) }
}

// Lets a pending read or write promise settle
async function settle() {
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  queryClient.clear()
  useSaveFailures.setState({ failures: [] })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("changeCaseDoc", () => {
  it("reads a document nothing has loaded before changing it, so the file isn't replaced", async () => {
    openCase("unread")
    const { doc, written } = fakeDoc({ status: "ok", data: ["a", "b"] })
    changeCaseDoc(doc, (items) => [...items, "c"])
    await settle()
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written).toEqual([["a", "b", "c"]])
  })

  it("never saves over a document that failed to read, and says why", async () => {
    openCase("damaged")
    const { doc, written } = fakeDoc({ status: "error", error: { kind: "Invalid", message: "checklist.json is damaged" } })
    changeCaseDoc(doc, (items) => [...items, "c"])
    await settle()
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written).toEqual([])
    expect(useSaveFailures.getState().failures).toEqual([
      { caseName: "damaged", part: "checklist", message: "checklist.json is damaged" },
    ])
  })

  it("writes once after a pause in changes, with the latest value", async () => {
    openCase("typing")
    const { doc, written } = fakeDoc({ status: "ok", data: [] })
    await loadCaseDoc(doc)
    changeCaseDoc(doc, (items) => [...items, "a"])
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS / 2)
    changeCaseDoc(doc, (items) => [...items, "b"])
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written).toEqual([["a", "b"]])
  })

  it("keeps a failed save listed until a later one succeeds", async () => {
    openCase("readonly")
    const { doc, failWrites } = fakeDoc({ status: "ok", data: [] })
    await loadCaseDoc(doc)
    failWrites("access denied")
    changeCaseDoc(doc, (items) => [...items, "a"])
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(useSaveFailures.getState().failures).toHaveLength(1)

    const fixed = fakeDoc({ status: "ok", data: [] })
    changeCaseDoc(fixed.doc, (items) => [...items, "b"])
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(useSaveFailures.getState().failures).toEqual([])
  })
})
