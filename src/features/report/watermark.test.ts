import { describe, it, expect } from "vitest"
import { reportWatermark, reportWatermarkHtml, REDSTRING_REPO_URL } from "./watermark"
import { numberFigures } from "./assemble"

describe("reportWatermark", () => {
  it("carries the mark, the repo link and an inline logo on its own line", () => {
    const wm = reportWatermark()
    expect(wm).toContain("Report created with [RedString]")
    expect(wm).toContain(REDSTRING_REPO_URL)
    expect(wm).toMatch(/\n!\[\]\(data:image\/png;base64,[\w+/=]+\)\n/)
  })

  it("uses a given repo url", () => {
    expect(reportWatermark("https://example.test/repo")).toContain("https://example.test/repo")
    expect(reportWatermarkHtml("https://example.test/repo")).toContain('href="https://example.test/repo"')
  })

  it("is appended after figure numbering so the logo isn't captioned as a figure", () => {
    const composed = numberFigures("![a shot](x.png)") + reportWatermark()
    expect(composed).toContain("Figure 1: a shot")
    expect(composed).not.toContain("Figure 2")
    expect(composed).toMatch(/!\[\]\(data:image\/png;base64,/)
  })

  it("renders a centred logo block for the preview", () => {
    const html = reportWatermarkHtml()
    expect(html).toContain('class="report-watermark"')
    expect(html).toContain('class="rw-logo"')
    expect(html).toContain("src=\"data:image/png;base64,")
  })
})
