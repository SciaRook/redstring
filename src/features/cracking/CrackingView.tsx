import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog"
import { Copy, Save, Plus } from "lucide-react";
import { api } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { useCaseDoc } from "../../lib/caseData/caseDoc"
import { CREDENTIALS } from "../../lib/caseData/docs"
import { compileRule, expand, compileRuleFile, PRESETS, HASHCAT_MODES, modeForFormat, PASS_TOKEN } from "./rules"
import { ToastFn } from "../shell/Toast";

const RULE_FILE = "redstring.rule"

export default function CrackingView({ onToast }: { onToast: ToastFn }) {
  const { t } = useTranslation()
  const creds = useCaseDoc(CREDENTIALS).data ?? []
  const [patterns, setPatterns] = useState(`${PASS_TOKEN}\n${PASS_TOKEN}1\n${PASS_TOKEN}!`)
  const [sample, setSample] = useState("password")
  const [mode, setMode] = useState("1000")

  const hashes = useMemo(() => creds.filter((c) => c.type === "hash"), [creds])
  const rows = useMemo(
    () =>
      patterns
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((pattern) => ({ pattern, rule: compileRule(pattern), example: expand(pattern, sample) })),
    [patterns, sample]
  )
  const ruleFile = useMemo(() => compileRuleFile(patterns), [patterns])
  const ruleCount = ruleFile ? ruleFile.split("\n").length : 0
  const command = `hashcat -m ${mode || "<mode>"} -a 0 hashes.txt wordlist.txt -r ${RULE_FILE}`

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text)
    onToast(t("cracking.copied"))
  }
  const addPreset = (pattern: string) => setPatterns((p) => `${p.trimEnd()}\n${pattern}`)
  const pickVaultHash = (id: string) => {
    const m = modeForFormat(hashes.find((h) => h.id === id)?.hashFormat)
    if (m) setMode(m)
  }
  const save = async () => {
    const dir = await open({ directory: true })
    if (typeof dir !== "string") return
    const result = await api.exportData(dir, RULE_FILE, ruleFile)
    if (result.status === "error") {
      onToast(errorMessage(result.error), "error")
      return
    }
    onToast(t("cracking.saved", { path: result.data }))
  }

  return (
    <div className="cracking-view">
      <div className="panel">
        <div className="surface-head">
          <strong>{t("cracking.patterns")}</strong>
          <span className="spacer" />
          <span className="hint">{t("cracking.tokenHint", { token: PASS_TOKEN })}</span>
        </div>
        <div className="crack-presets">
          {PRESETS.map((p) => (
            <button key={p.pattern} className="chip" title={p.pattern} onClick={() => addPreset(p.pattern)}>
              <Plus size={11} /> {p.label}
            </button>
          ))}
        </div>
        <textarea
          className="mono crack-patterns"
          rows={6}
          spellCheck={false}
          value={patterns}
          onChange={(e) => setPatterns(e.target.value)}
        />
        <div className="crack-sample">
          <label>{t("cracking.sample")}</label>
          <input className="mono" value={sample} onChange={(e) => setSample(e.target.value)} />
        </div>
      </div>

      <div className="panel">
        <div className="surface-head">
          <strong>{t("cracking.rules")}</strong>
          <span className="hint">{t("cracking.ruleCount", { n: ruleCount })}</span>
          <span className="spacer" />
          <button disabled={!ruleFile} onClick={() => copy(ruleFile)}>
            <Copy size={13} /> {t("cracking.copy")}
          </button>
          <button disabled={!ruleFile} onClick={save}>
            <Save size={13} /> {t("cracking.save")}
          </button>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>{t("cracking.colPattern")}</th>
              <th>{t("cracking.colRule")}</th>
              <th>{t("cracking.colExample")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.pattern}-${i}`} className={r.rule === null ? "crack-invalid" : ""}>
                <td className="mono">{r.pattern}</td>
                <td className="mono">{r.rule ?? t("cracking.noToken")}</td>
                <td className="mono">{r.rule === null ? "" : r.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="surface-head"><strong>{t("cracking.command")}</strong></div>
        <div className="crack-mode">
          <label>{t("cracking.mode")}</label>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {HASHCAT_MODES.map((m) => (
              <option key={m.m} value={m.m}>{m.label}</option>
            ))}
          </select>
          {hashes.length > 0 && (
            <>
              <label>{t("cracking.fromVault")}</label>
              <select value="" onChange={(e) => e.target.value && pickVaultHash(e.target.value)}>
                <option value="">{t("cracking.pickHash")}</option>
                {hashes.map((h) => (
                  <option key={h.id} value={h.id}>
                    {(h.username || t("intel.creds.noUser")) + (h.hashFormat ? ` · ${h.hashFormat}` : "")}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <div className="crack-cmd">
          <code className="mono">{command}</code>
          <button className="icon-btn" title={t("cracking.copy")} onClick={() => copy(command)}>
            <Copy size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
