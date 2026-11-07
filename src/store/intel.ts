import { create } from "zustand";
import { api } from "../lib/api";
import { Credential, Finding } from "../features/intel/types";

interface IntelStore {
  caseName: string
  creds: Credential[]
  findings: Finding[]
  load: (caseName: string) => Promise<void>
  setCreds: (creds: Credential[]) => void
  setFindings: (findings: Finding[]) =>  void
}

let credTimer: number | undefined
let findTimer: number | undefined

export const useIntel = create<IntelStore>((set, get) => ({
  caseName: "",
  creds: [],
  findings: [],

  load: async (caseName) => {
    const [creds, findings] = await Promise.all([
      api.readCaseDoc<Credential[]>(caseName, "creds.json"),
      api.readCaseDoc<Finding[]>(caseName, "findings.json"),
    ])
    set({ caseName, creds: creds ?? [], findings: findings ?? [] })
  },

  setCreds: (creds) => {
    set({ creds })
    const { caseName } = get()
    if (!caseName) return
    if (credTimer) window.clearTimeout(credTimer)
    credTimer = window.setTimeout(() => void api.writeCaseDoc(caseName, "creds.json", creds), 500)
  },

  setFindings: (findings) => {
    set({ findings })
    const { caseName } = get()
    if (!caseName) return
    if (findTimer) window.clearTimeout(findTimer)
    findTimer = window.setTimeout(() => void api.writeCaseDoc(caseName, "findings.json", findings), 500)
  },
}))
