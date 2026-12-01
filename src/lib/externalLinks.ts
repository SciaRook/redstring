// This handles schemes given to the OS browser
const EXTERNAL_SCHEME = /^(https?|mailto|tel|ftp):/i

export function isExternalHref(href: string | null): href is string {
  return href !== null && EXTERNAL_SCHEME.test(href)
}

// Intercept links and hand externals to the system browser
export function installExternalLinkHandler(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented) return
    const target = e.target
    const anchor = target instanceof Element ? target.closest("a") : null
    const href = anchor?.getAttribute("href") ?? null
    if (!isExternalHref(href)) return
    e.preventDefault()
    void import("@tauri-apps/plugin-opener").then((m) => m.openUrl(href))
  }
  // auxclick catches a middle click which would otherwise open in the webview
  document.addEventListener("click", onClick)
  document.addEventListener("auxclick", onClick)
  return () => {
    document.removeEventListener("click", onClick)
    document.removeEventListener("auxclick", onClick)
  }
}
