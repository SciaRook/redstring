import { create } from "zustand"
import type { SavedPart } from "./docs"

export interface SaveFailure {
  caseName: string
  part: SavedPart
  message: string
}

// Parts of a case whose latest save failed
// This is for the status bar to say what isn't on disk
export const useSaveFailures = create<{ failures: SaveFailure[] }>(() => ({ failures: [] }))

function withoutPart(failures: SaveFailure[], caseName: string, part: SavedPart): SaveFailure[] {
  return failures.filter((f) => f.caseName !== caseName || f.part !== part)
}

export function recordSaveFailure(failure: SaveFailure) {
  useSaveFailures.setState(({ failures }) => ({
    failures: [...withoutPart(failures, failure.caseName, failure.part), failure],
  }))
}

export function clearSaveFailure(caseName: string, part: SavedPart) {
  const { failures } = useSaveFailures.getState()
  const remaining = withoutPart(failures, caseName, part)
  // Most saves succeed with nothing to clear and shouldn't re-render the status bar
  if (remaining.length !== failures.length) useSaveFailures.setState({ failures: remaining })
}
