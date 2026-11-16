export interface Cover {
  on: boolean
  classification: string
  subtitle: string
  logo: string
}

export const DEFAULT_COVER: Cover = { on: false, classification: "", subtitle: "", logo: "" }

export interface ReportState {
  overrides: Record<string, string>
  on: Record<string, boolean>
  order: string[]
  cover?: Cover
  redact?: boolean
}
