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
  embeds?: Map<string, string>
}

const EMBED = /!\[\[([^\]]+)\]\]/g
const LINK = /\[\[([^\]]+)\]\]/g

interface EmbedSlot {
  name: string
  path: string
  content: string
}

function preprocess(src: string, ctx: PreviewCtx, slots: Map<string, EmbedSlot>): string {
  let embedId = 0
  let out = src.replace(EMBED, (_m, inner: string) => {
    const name = (inner.split("|")[0] ?? "").trim()
    const notePath = ctx.resolveNote(name)
    if (notePath) {
      const content = ctx.embeds?.get(notePath)
      if (content != null) {
        const id = `${embedId++}`
        slots.set(id, { name, path: notePath, content })
        return `\n\n%%RSEMBED:${id}%%\n\n`
      }
      return `[${name}](#wiki:${encodeURIComponent(name)})`
    }
    const path = ctx.resolveImage(name)
    if (!path) return `\`missing image: ${name}\``
    return `![${name}](${convertFileSrc(path)})`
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

// Embedded notes render recursively; `seen` carries the note paths up the stack so a cycle can't loop forever
export function renderMarkdown(src: string, ctx: PreviewCtx, seen: Set<string> = new Set()): string {
  const slots = new Map<string, EmbedSlot>()
  let html = md.render(preprocess(src, ctx, slots))
  for (const [id, slot] of slots) {
    const head = `<a class="md-embed-head" href="#wiki:${encodeURIComponent(slot.name)}">${md.utils.escapeHtml(slot.name)}</a>`
    const body = seen.has(slot.path)
      ? `<div class="md-embed-cycle">Circular embed of ${md.utils.escapeHtml(slot.name)}</div>`
      : `<div class="md-embed-body">${renderMarkdown(slot.content, ctx, new Set([...seen, slot.path]))}</div>`
    html = html.split(`<p>%%RSEMBED:${id}%%</p>`).join(`<div class="md-embed">${head}${body}</div>`)
  }
  return html
}
