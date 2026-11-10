import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { renderMarkdown } from "../../lib/markdown";

export default function ReferenceViewer({ path }: { path: string }) {
  const { settings } = useApp()
  const [content, setContent] = useState("")
  const [err, setErr] = useState("")

  useEffect(() => {
    let active = true
    api
      .readReference(path)
      .then((c) => active && setContent(c))
      .catch((e) => active && setErr(String(e)))
    return () => {
      active = false;
    }
  }, [path])

  const source = path.replace(/^@ref\//, "").split("/")[0]
  const html = renderMarkdown(content, {
    vaultRoot: settings?.vaultRoot ?? "",
    caseDir: "",
    resolveImage: () => null,
    resolveNote: () => null,
  })

  return (
    <div className="main" style={{ flex: 1 }}>
      <div className="toolbar">
        <span className="pill">reference</span>
        <span className="mono" style={{ color: "var(--text-dim)", fontSize: "0.857rem" }}>
          {source}
        </span>
        <span className="spacer" />
        <span className="hint">read only</span>
      </div>
      {err ? (
        <div className="panel pill warn">{err}</div>
      ) : (
        <div className="preview" dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </div>
  )
}
