import MarkdownIt from "markdown-it";
import hljs from "highlight.js"
import { convertFileSrc } from "@tauri-apps/api/core";

const md: InstanceType<typeof MarkdownIt> = new MarkdownIt({
  html: false,
  linkify: true,
  highlight(str: string, lang: string): string {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang }).value}</code></pre>`
      } catch {
        // fall through to default escaping
      }
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
  },
})

const TASK_RE = /^\[([ xX])\]\s+/
md.core.ruler.after("inline", "task-list", (state) => {
  const tokens = state.tokens
  for (let i = 0; i + 2 < tokens.length; i++) {
    const li = tokens[i]
    const para = tokens[i + 1]
    const inline = tokens[i + 2]
    if (!li || !para || !inline) continue
    if (li.type !== "list_item_open" || para.type !== "paragraph_open" || inline.type !== "inline") continue
    const m = TASK_RE.exec(inline.content)
    if (!m) continue
    const checked = (m[1] ?? "").toLowerCase() === "x"
    inline.content = inline.content.slice(m[0].length)
    const children = inline.children ?? []
    const first = children[0]
    if (first && first.type === "text") first.content = first.content.replace(TASK_RE, "")
    const box = new state.Token("html_inline", "", 0)
    box.content = `<input class="task-checkbox" type="checkbox" disabled${checked ? " checked" : ""}> `
    inline.children = [box, ...children]
    li.attrJoin("class", "task-list-item")
  }
})

const CALLOUT_RE = /^\[!(\w+)\][ \t]*([^\n]*)/
md.core.ruler.after("inline", "callout", (state) => {
  const tokens = state.tokens
  for (let i = 0; i + 2 < tokens.length; i++) {
    const bq = tokens[i]
    const para = tokens[i + 1]
    const inline = tokens[i + 2]
    if (!bq || !para || !inline) continue
    if (bq.type !== "blockquote_open" || para.type !== "paragraph_open" || inline.type !== "inline") continue
    const m = CALLOUT_RE.exec(inline.content)
    if (!m) continue
    const type = (m[1] ?? "").toLowerCase()
    const title = (m[2] ?? "").trim() || type.charAt(0).toUpperCase() + type.slice(1)
    bq.attrJoin("class", `callout callout-${type}`)
    inline.content = inline.content.slice(m[0].length)
    // Drop the title line from the rendered children, keep the body
    const children = inline.children ?? []
    let cut = 0
    while (cut < children.length && children[cut]?.type !== "softbreak") cut++
    if (cut < children.length) cut++
    const titleTok = new state.Token("html_inline", "", 0)
    titleTok.content = `<span class="callout-title">${md.utils.escapeHtml(title)}</span>`
    inline.children = [titleTok, ...children.slice(cut)]
  }
})

export interface PreviewCtx {
  vaultRoot: string
  caseDir: string
  resolveImage: (name: string) => string | null
  resolveNote: (target: string) => string | null
}

const EMBED = /!\[\[([^\]]+)\]\]/g
const LINK = /\[\[([^\]]+)\]\]/g

function preprocess(src: string, ctx: PreviewCtx): string {
  let out = src.replace(EMBED, (_m, inner: string) => {
    const name = (inner.split("|")[0] ?? "").trim()
    const path = ctx.resolveImage(name)
    if (!path) return `\`missing image: ${name}\``
    const url = convertFileSrc(path)
    return `![${name}](${url})`
  })
  out = out.replace(LINK, (_m, inner: string) => {
    const [rawTarget = "", alias] = inner.split("|")
    const noteName = (rawTarget.split("#")[0] ?? "").trim()
    const label = (alias ?? "").trim() || noteName || rawTarget.trim()
    const scheme = ctx.resolveNote(noteName) ? "wiki" : "wiki-missing"
    return `[${label}](#${scheme}:${encodeURIComponent(noteName)})`
  })
  return out
}

export function renderMarkdown(src: string, ctx: PreviewCtx): string {
  return md.render(preprocess(src, ctx))
}
