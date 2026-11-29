import { useState } from "react";
import { useTranslation } from "react-i18next";

type Pref = "light" | "dark" | "system";
export function applyTheme(p: Pref) {
  const dark = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  try { localStorage.setItem("theme", p); } catch { /* ignore */ }
}

export default function ThemeToggle() {
  const { t } = useTranslation();
  const [pref, setPref] = useState<Pref>(() => (localStorage.getItem("theme") as Pref) || "light");
  return (
    <label className="text-sm text-muted">
      <span className="sr-only">{t("theme.label")}</span>
      <select
        className="rounded-md border border-border bg-surface px-2 py-1 text-text"
        value={pref}
        onChange={(e) => { const v = e.target.value as Pref; setPref(v); applyTheme(v); }}
      >
        {(["light", "dark", "system"] as Pref[]).map((p) => <option key={p} value={p}>{t(`theme.${p}`)}</option>)}
      </select>
    </label>
  );
}
