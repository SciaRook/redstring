import { queryOptions } from "@tanstack/react-query"
import { api } from "../../lib/api"
import { caseKey } from "../../lib/caseData/client"
import { unwrap } from "../../lib/errors"

export function snapshotsQuery(caseName: string) {
  return queryOptions({
    queryKey: [...caseKey(caseName), "snapshots"],
    queryFn: async () => unwrap(await api.listSnapshots(caseName)),
  })
}
