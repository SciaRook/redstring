import { errorMessage } from "../../lib/errors"
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { renderMarkdown } from "../../lib/markdown";

export default function ReferenceViewer({ path }: { path: string }) {
  const { t } = useTranslation()
  const { settings } = useApp()
  const [content, setContent] = useState("")
  const [err, setErr] = useState("")

  useEffect(() => {
    let active = true
    api
      .readReference(path)
      .then((c) => active && setContent(c))
      .catch((e) => active && setErr(errorMessage(e)))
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
        <span className="pill">{t("ref.badge")}</span>
        <span className="mono toolbar-path">{source}</span>
        <span className="spacer" />
        <span className="hint">{t("ref.readOnly")}</span>
      </div>
      {err ? (
        <div className="panel pill warn">{err}</div>
      ) : (
        <div className="preview" dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </div>
  )
}
