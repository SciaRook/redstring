import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { useReactFlow, getNodesBounds } from "@xyflow/react"
import { open, save } from "@tauri-apps/plugin-dialog"
import { toPng, toJpeg } from "html-to-image"
import { api, type ScanHost } from "../../lib/api"
import { errorMessage, unwrap } from "../../lib/errors"
import { cssColor } from "../../lib/theme"
import { mergeFindings } from "../../store/intel"
import { logActivity } from "../../store/activity"
import type { CanvasNode } from "./nodeData"

// Blank margin kept around the graph in the exported image
const EXPORT_PADDING = 40
const JPEG_QUALITY = 0.95

interface CanvasTransfer {
  importScan: () => Promise<void>
  exportImage: () => Promise<void>
}

// Importing an nmap/nessus scan onto the canvas and exporting the canvas as an image
// Both are file-dialog and backend round-trips that report via `notify`
export function useCanvasTransfer(
  nodes: CanvasNode[],
  caseName: string,
  mergeScan: (hosts: ScanHost[]) => { added: number; updated: number },
  notify: (message: string) => void,
): CanvasTransfer {
  const { t } = useTranslation()
  const rf = useReactFlow()

  const importScan = useCallback(async () => {
    const path = await open({
      multiple: false,
      filters: [{ name: "Scan import", extensions: ["xml", "gnmap", "nmap", "nessus"] }],
    })
    if (typeof path !== "string") return
    try {
      const result = unwrap(await api.importScan(path))
      const { added, updated } = mergeScan(result.hosts)
      const findings = await mergeFindings(result.findings)
      notify(t("canvas.imported", { count: result.hosts.length, added, updated, findings }))
      logActivity(t("intel.activity.auto.scan", { count: result.hosts.length, findings }), "scan")
      setTimeout(() => rf.fitView({ duration: 300 }), 50)
    } catch (e) {
      notify(errorMessage(e))
    }
  }, [mergeScan, rf, t, notify])

  const exportImage = useCallback(async () => {
    if (nodes.length === 0) {
      notify(t("canvas.nothingToExport"))
      return
    }
    const path = await save({
      defaultPath: `${caseName || "canvas"}.png`,
      filters: [
        { name: "PNG image", extensions: ["png"] },
        { name: "JPEG image", extensions: ["jpg", "jpeg"] },
      ],
    })
    if (!path) return
    const el = document.querySelector<HTMLElement>(".react-flow__viewport")
    if (!el) return
    // Fit the whole graph at 1:1 regardless of current pan/zoom
    const bounds = getNodesBounds(nodes)
    const width = Math.ceil(bounds.width + EXPORT_PADDING * 2)
    const height = Math.ceil(bounds.height + EXPORT_PADDING * 2)
    const opts = {
      backgroundColor: cssColor("--bg", "#0d1117"),
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${-bounds.x + EXPORT_PADDING}px, ${-bounds.y + EXPORT_PADDING}px)`,
      },
    }
    try {
      const jpg = /\.jpe?g$/i.test(path)
      const dataUrl = jpg ? await toJpeg(el, { ...opts, quality: JPEG_QUALITY }) : await toPng(el, opts)
      unwrap(await api.exportImage(path, dataUrl))
      notify(t("canvas.imageSaved"))
    } catch (e) {
      notify(errorMessage(e))
    }
  }, [nodes, caseName, t, notify])

  return { importScan, exportImage }
}
