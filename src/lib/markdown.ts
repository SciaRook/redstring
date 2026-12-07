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
