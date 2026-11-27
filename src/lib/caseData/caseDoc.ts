import { queryOptions, useQuery } from "@tanstack/react-query"
import { useApp } from "../../store/app"
import { errorMessage, unwrap } from "../errors"
import { caseKey, queryClient } from "./client"
import type { CaseDoc } from "./docs"
import { clearSaveFailure, recordSaveFailure } from "./saveFailures"

// Typing in a field changes a document on every key. Writes should wait for a pause
const SAVE_DELAY_MS = 500

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>()
const saveQueues = new Map<string, Promise<void>>()

function docQuery<T>(doc: CaseDoc<T>, caseName: string) {
  return queryOptions({
    queryKey: [...caseKey(caseName), doc.name],
    queryFn: async () => unwrap(await doc.read(caseName)),
  })
}

function openCaseName(): string | undefined {
  return useApp.getState().current?.meta.name
}

export function useCaseDoc<T>(doc: CaseDoc<T>) {
  const caseName = useApp((s) => s.current?.meta.name ?? "")
  return useQuery({ ...docQuery(doc, caseName), enabled: caseName !== "" })
}

export async function loadCaseDoc<T>(doc: CaseDoc<T>): Promise<T> {
  const caseName = openCaseName()
  if (!caseName) throw new Error("No case is open")
  return queryClient.ensureQueryData(docQuery(doc, caseName))
}

// Changes the open case's copy now and saves it shortly after
export function changeCaseDoc<T>(doc: CaseDoc<T>, change: (current: T) => T): void {
  const caseName = openCaseName()
  if (!caseName) return
  const query = docQuery(doc, caseName)
  const apply = () => {
    queryClient.setQueryData(query.queryKey, (current) => (current === undefined ? current : change(current)))
    scheduleSave(doc, caseName)
  }
  // Applied in the same tick when loaded, a controlled input keeps its caret
  if (queryClient.getQueryData(query.queryKey) !== undefined) {
    apply()
    return
  }
  // Read first. Subsequent changes made before the file loaded never replaces it
  queryClient.ensureQueryData(query).then(apply, (error: unknown) =>
    recordSaveFailure({ caseName, part: doc.name, message: errorMessage(error) })
  )
}

function scheduleSave<T>(doc: CaseDoc<T>, caseName: string) {
  const id = `${caseName}/${doc.name}`
  clearTimeout(saveTimers.get(id))
  const timer = setTimeout(() => {
    saveTimers.delete(id)
    const previous = saveQueues.get(id) ?? Promise.resolve()
    saveQueues.set(id, previous.then(() => save(doc, caseName)))
  }, SAVE_DELAY_MS)
  saveTimers.set(id, timer)
}

// One failure shouldn't stop the saves queued behind it
async function save<T>(doc: CaseDoc<T>, caseName: string) {
  const value = queryClient.getQueryData(docQuery(doc, caseName).queryKey)
  if (value === undefined) return
  try {
    const result = await doc.write(caseName, value)
    if (result.status === "error") {
      recordSaveFailure({ caseName, part: doc.name, message: errorMessage(result.error) })
      return
    }
    clearSaveFailure(caseName, doc.name)
  } catch (error) {
    recordSaveFailure({ caseName, part: doc.name, message: errorMessage(error) })
  }
}
