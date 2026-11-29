import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

interface Item { id: string; title: string | null; buyer_name: string | null; country: string | null; published_at: string | null; deadline_at: string | null; source_url: string | null }

export default function Opportunities() {
  const { t } = useTranslation();
  const [q, setQ] = useState(""), [country, setCountry] = useState("");
  const [items, setItems] = useState<Item[]>([]), [cursor, setCursor] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async (reset: boolean, from?: string | null) => {
    setState("loading");
    const p = new URLSearchParams(); if (q) p.set("q", q); if (country) p.set("country", country); if (from) p.set("cursor", from);
    try {
      const r = await fetch(`/api/notices?${p}`); if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { items: Item[]; next_cursor: string | null };
      setItems((prev) => (reset ? d.items : [...prev, ...d.items])); setCursor(d.next_cursor); setState("ready");
    } catch { setState("error"); }
  }, [q, country]);
  useEffect(() => { load(true); }, [load]);

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("app.opportunities")}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <input aria-label={t("opp.search")} className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2" placeholder={t("opp.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <input aria-label={t("opp.country")} maxLength={2} className="w-20 rounded-md border border-border bg-surface px-3 py-2 uppercase" placeholder="NO" value={country} onChange={(e) => setCountry(e.target.value)} />
      </div>
      {state === "error" && <p role="alert" className="mt-4">{t("opp.error")}</p>}
      {state === "ready" && items.length === 0 && <p className="mt-4 text-muted">{t("app.empty")}</p>}
      <ul className="mt-4 divide-y divide-border rounded-md border border-border bg-surface">
        {items.map((n) => (
          <li key={n.id} className="p-3">
            <div className="font-semibold">{n.source_url ? <a className="hover:underline" href={n.source_url} rel="noopener noreferrer" target="_blank">{n.title ?? n.id}</a> : (n.title ?? n.id)}</div>
            <div className="text-sm"><Link className="underline" to={`/app/brief/${n.id}`}>{t("brief.print")}</Link></div>
            <div className="text-sm text-muted">{[n.buyer_name, n.country, n.deadline_at && `${t("opp.deadline")} ${n.deadline_at.slice(0, 10)}`].filter(Boolean).join(" · ")}</div>
          </li>
        ))}
      </ul>
      {cursor && <button className="mt-4 rounded-md bg-brand px-4 py-2 font-semibold text-on-brand" disabled={state === "loading"} onClick={() => load(false, cursor)}>{t("opp.more")}</button>}
    </div>
  );
}
