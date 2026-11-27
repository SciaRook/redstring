import { changeCaseDoc } from "../lib/caseData/caseDoc"
import { CHECKLIST } from "../lib/caseData/docs"

export function toggleChecklistItem(id: string) {
  changeCaseDoc(CHECKLIST, (done) => (done.includes(id) ? done.filter((x) => x !== id) : [...done, id]))
}
