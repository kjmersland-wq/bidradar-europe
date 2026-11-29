import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface Alert { id: string; score: number; reasons: string[]; read_at: string | null; title: string | null; buyer_name: string | null; deadline_at: string | null; source_url: string | null }

export default function Alerts() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Alert[]>([]);
  useEffect(() => { fetch("/api/alerts").then((r) => (r.ok ? r.json() : { items: [] })).then((d) => setItems(d.items)).catch(() => {}); }, []);
  const read = (id: string) => { fetch(`/api/alerts/${id}/read`, { method: "POST" }); setItems((p) => p.map((a) => (a.id === id ? { ...a, read_at: "now" } : a))); };
  if (!items.length) return null;
  return (
    <section aria-label={t("alerts.title")} className="mt-4 rounded-md border border-border bg-surface p-3">
      <h2 className="text-lg font-semibold">{t("alerts.title")}</h2>
      <ul className="mt-2 space-y-2">
        {items.map((a) => (
          <li key={a.id} className={`text-sm ${a.read_at ? "opacity-60" : ""}`}>
            <span className="font-semibold">{a.title ?? "—"}</span> · {t("alerts.deadline", { date: a.deadline_at?.slice(0, 10) })} · {t("match.score", { score: a.score })}
            {a.source_url && <> · <a className="underline" href={a.source_url} target="_blank" rel="noopener noreferrer">{t("alerts.open")}</a></>}
            {!a.read_at && <button className="ml-2 underline" onClick={() => read(a.id)}>{t("alerts.markRead")}</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
