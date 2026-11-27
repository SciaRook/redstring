import { unwrap } from "../../lib/errors"
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useApp } from "../../store/app";
import { renderMarkdown } from "../../lib/markdown";

export default function ReferenceViewer({ path }: { path: string }) {
  const { t } = useTranslation()
  const { settings } = useApp()
  const reference = useQuery({ queryKey: ["reference", path], queryFn: async () => unwrap(await api.readReference(path)) })
  const content = reference.data ?? ""
  const err = reference.error?.message ?? ""

  const source = path.replace(/^@ref\//, "").split("/")[0]
  const html = renderMarkdown(content, {
    vaultRoot: settings?.vaultRoot ?? "",
    caseDir: "",
    resolveImage: () => null,
    resolveNote: () => null,
  })

  return (
    <div className="main u-flex-1">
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
