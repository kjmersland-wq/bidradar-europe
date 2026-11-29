import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

type Row = Record<string, string | number | null>;
interface Col { key: string; label: string; fmt?: (v: string | number | null, r: Row) => string }

export function useRows(path: string, country: string) {
  const [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState(false);
  useEffect(() => {
    setRows(null); setErr(false);
    const p = new URLSearchParams(); if (country) p.set("country", country);
    fetch(`${path}?${p}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setRows(d.items)).catch(() => setErr(true));
  }, [path, country]);
  return { rows, err };
}

export function DataPage({ title, path, cols }: { title: string; path: string; cols: Col[] }) {
  const { t } = useTranslation();
  const [country, setCountry] = useState("");
  const { rows, err } = useRows(path, country);
  return (
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <input aria-label={t("opp.country")} maxLength={2} className="mt-4 w-20 rounded-md border border-border bg-surface px-3 py-2 uppercase" placeholder="NO" value={country} onChange={(e) => setCountry(e.target.value)} />
      {err && <p role="alert" className="mt-4">{t("analytics.error")}</p>}
      {rows && rows.length === 0 && <p className="mt-4 text-muted">{t("app.empty")}</p>}
      {rows && rows.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-md border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead><tr>{cols.map((c) => <th key={c.key} scope="col" className="border-b border-border p-2">{c.label}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c.key} className="border-b border-border p-2">{c.fmt ? c.fmt(r[c.key] ?? null, r) : (r[c.key] ?? "—")}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Analytics() {
  const { t } = useTranslation();
  return <DataPage title={t("app.analytics")} path="/api/analytics/buyers" cols={[
    { key: "buyer_name", label: t("analytics.buyer") }, { key: "country", label: t("opp.country") },
    { key: "procurements", label: t("analytics.procurements") }, { key: "last_published", label: t("analytics.last"), fmt: (v) => String(v ?? "—").slice(0, 10) }]} />;
}

export function Competitors() {
  const { t } = useTranslation();
  return <DataPage title={t("app.competitors")} path="/api/analytics/competitors" cols={[
    { key: "supplier", label: t("analytics.supplier") }, { key: "awards", label: t("analytics.awards") },
    { key: "total_value_minor", label: t("analytics.value"), fmt: (v, r) => (v == null ? "—" : `${(Number(v) / 100).toLocaleString()} (${r.awards_with_value}/${r.awards})`) },
    { key: "last_award", label: t("analytics.last"), fmt: (v) => String(v ?? "—").slice(0, 10) }]} />;
}
