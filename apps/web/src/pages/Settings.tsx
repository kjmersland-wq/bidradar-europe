import { FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const split = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

export default function Settings() {
  const { t } = useTranslation();
  const [f, setF] = useState({ company_name: "", cpv: "", countries: "", keywords: "", min: "", max: "" });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  useEffect(() => {
    fetch("/api/profile").then((r) => r.json()).then((p) => setF({
      company_name: p.company_name ?? "", cpv: p.cpv.join(", "), countries: p.countries.join(", "), keywords: p.keywords.join(", "),
      min: p.min_value_minor == null ? "" : String(p.min_value_minor / 100), max: p.max_value_minor == null ? "" : String(p.max_value_minor / 100) })).catch(() => setStatus("error"));
  }, []);
  const minor = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? null : Math.round(Number(s) * 100));
  async function save(e: FormEvent) {
    e.preventDefault(); setStatus("saving");
    const r = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ company_name: f.company_name, cpv: split(f.cpv), countries: split(f.countries), keywords: split(f.keywords), min_value_minor: minor(f.min), max_value_minor: minor(f.max) }) });
    setStatus(r.ok ? "saved" : "error");
  }
  const field = (k: keyof typeof f, label: string, hint?: string) => (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <input className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
  return (
    <form onSubmit={save} className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">{t("app.settings")}</h1>
      <h2 className="text-lg font-semibold">{t("profile.title")}</h2>
      {field("company_name", t("profile.company"))}
      {field("cpv", t("profile.cpv"), t("profile.cpvHint"))}
      {field("countries", t("profile.countries"), t("profile.countriesHint"))}
      {field("keywords", t("profile.keywords"), t("profile.keywordsHint"))}
      <div className="grid grid-cols-2 gap-3">{field("min", t("profile.min"))}{field("max", t("profile.max"))}</div>
      <button disabled={status === "saving"} className="rounded-md bg-brand px-4 py-2 font-semibold text-on-brand">{t("profile.save")}</button>
      <span role="status" className="ml-3 text-sm">{status === "saved" ? t("profile.saved") : status === "error" ? t("profile.error") : ""}</span>
    </form>
  );
}
