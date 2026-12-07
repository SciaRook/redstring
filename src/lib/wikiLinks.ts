import { useApp, resolveNote } from "../store/app"

const WIKI_HREF = /^#wiki(-missing)?:/

function noteTitle(path: string): string {
  const segment = path.split(/[\\/]/).pop() ?? path
  return segment.replace(/\.md$/i, "")
}

export function installWikiLinkHandler(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented) return
    const target = e.target
    const anchor = target instanceof Element ? target.closest("a") : null
    const href = anchor?.getAttribute("href") ?? null
    if (!href || !WIKI_HREF.test(href)) return
    e.preventDefault()
    const name = decodeURIComponent(href.slice(href.indexOf(":") + 1))
    const app = useApp.getState()
    const path = resolveNote(app.nameIndex, name, app.current?.notes)
    if (path) app.openTab({ id: path, kind: "note", title: noteTitle(path), path })
  }
  document.addEventListener("click", onClick)
  document.addEventListener("auxclick", onClick)
  return () => {
    document.removeEventListener("click", onClick)
    document.removeEventListener("auxclick", onClick)
  }
}
