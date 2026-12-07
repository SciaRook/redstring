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

describe("renderMarkdown task lists", () => {
  it("renders an unchecked task item with a disabled checkbox and no [ ] text", () => {
    const html = renderMarkdown("- [ ] do the thing", ctx([]))
    expect(html).toContain('class="task-list-item"')
    expect(html).toContain('type="checkbox" disabled')
    expect(html).not.toContain("[ ]")
    expect(html).toContain("do the thing")
  })

  it("renders a checked task item as checked", () => {
    expect(renderMarkdown("- [x] done", ctx([]))).toContain('type="checkbox" disabled checked')
  })
})

describe("renderMarkdown callouts", () => {
  it("renders an Obsidian callout with a type class and title", () => {
    const html = renderMarkdown("> [!warning] Be careful\n> watch out", ctx([]))
    expect(html).toContain('class="callout callout-warning"')
    expect(html).toContain('<span class="callout-title">Be careful</span>')
    expect(html).toContain("watch out")
  })

  it("defaults the title to the capitalised type", () => {
    const html = renderMarkdown("> [!note]\n> body", ctx([]))
    expect(html).toContain('class="callout callout-note"')
    expect(html).toContain('<span class="callout-title">Note</span>')
  })
})
