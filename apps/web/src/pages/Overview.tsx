import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Alerts from "../components/Alerts";

interface Match { id: string; title: string | null; buyer_name: string | null; country: string | null; source_url: string | null; match: { score: number; reasons: string[] } }

export default function Overview() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Match[] | null>(null), [err, setErr] = useState(false);
  useEffect(() => { fetch("/api/matches").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setItems(d.items)).catch(() => setErr(true)); }, []);
  return (
    <div>
      <h1 className="text-2xl font-bold">{t("app.overview")}</h1>
      <Alerts />
      <h2 className="mt-4 text-lg font-semibold">{t("match.title")}</h2>
      {err && <p role="alert" className="mt-2">{t("match.error")}</p>}
      {items && items.length === 0 && <p className="mt-2 text-muted">{t("match.empty")} <Link className="underline" to="/app/settings">{t("app.settings")}</Link></p>}
      <ul className="mt-3 space-y-3">
        {items?.map((n) => (
          <li key={n.id} className="rounded-md border border-border bg-surface p-3">
            <div className="flex items-baseline justify-between gap-3">
              <div className="font-semibold">{n.source_url ? <a className="hover:underline" href={n.source_url} target="_blank" rel="noopener noreferrer">{n.title ?? n.id}</a> : (n.title ?? n.id)}</div>
              <span className="whitespace-nowrap rounded-md bg-brand px-2 py-0.5 text-sm font-semibold text-on-brand">{t("match.score", { score: n.match.score })}</span>
            </div>
            <div className="text-sm text-muted">{[n.buyer_name, n.country].filter(Boolean).join(" · ")}</div>
            <div className="mt-1 text-sm"><Link className="underline" to={`/app/brief/${n.id}`}>{t("brief.print")}</Link></div>
            <ul className="mt-2 list-disc pl-5 text-sm">{n.match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
