import { BootState } from "../../store/app"

export interface BootStatus {
  key: string
  name?: string
}

export function bootStatus(boot: BootState): BootStatus | null {
  switch (boot.phase) {
    case "ready":
      return null
    case "error":
      return { key: "boot.error" }
    case "loading":
      if (boot.step === "openingCase") return { key: "boot.openingCase", name: boot.caseName }
      return { key: `boot.${boot.step}` }
  }
}
