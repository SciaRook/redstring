import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle, AlertTriangle, XCircle, X } from "lucide-react";

export type ToastKind = "ok" | "warn" | "error"
export type ToastFn = (message: string, kind?: ToastKind) => void

export function copyWithToast(text: string, onToast: ToastFn, confirmation: string): void {
  void navigator.clipboard.writeText(text)
  onToast(confirmation)
}

const ICON = { ok: CheckCircle, warn: AlertTriangle, error: XCircle }

export function Toast({ message, kind, onClose }: { message: string; kind: ToastKind; onClose: () => void }) {
  const { t } = useTranslation()
  const Icon = ICON[kind]
  useEffect(() => {
    const id = window.setTimeout(onClose, kind === "error" ? 6000: 3500)
    return () => window.clearTimeout(id)
  }, [message, kind, onClose])
  return (
    <div className={`toast toast-${kind}`} role="status">
      <Icon size={15} className="toast-icon" />
      <span className="toast-msg">{message}</span>
      <button className="toast-close" onClick={onClose} aria-label={t("common.dismiss")}>
        <X size={13} />
      </button>
    </div>
  )
}
