import { describe, it, expect } from "vitest"
import { renderMarkdown, type PreviewCtx } from "./markdown"

const ctx = (existing: string[]): PreviewCtx => ({
  vaultRoot: "",
  caseDir: "",
  resolveImage: () => null,
  resolveNote: (t) => (existing.includes(t.toLowerCase()) ? `${t}.md` : null),
})

describe("renderMarkdown wiki-links", () => {
  it("renders a resolvable wiki-link as a #wiki: anchor", () => {
    const html = renderMarkdown("[[RealNote]]", ctx(["realnote"]))
    expect(html).toContain('href="#wiki:RealNote"')
    expect(html).toContain(">RealNote<")
  })

  it("renders an unresolved wiki-link as a dim #wiki-missing: anchor", () => {
    expect(renderMarkdown("[[Ghost]]", ctx([]))).toContain('href="#wiki-missing:Ghost"')
  })

  it("uses the alias as the label and resolves the note part before #heading", () => {
    const html = renderMarkdown("[[RealNote#Section|see here]]", ctx(["realnote"]))
    expect(html).toContain('href="#wiki:RealNote"')
    expect(html).toContain(">see here<")
  })
})
