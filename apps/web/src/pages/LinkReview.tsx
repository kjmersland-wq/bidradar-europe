import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface Item { a: string; b: string; score: number; evidence: string[]; a_title: string | null; b_title: string | null; a_buyer: string | null; a_published: string | null; b_published: string | null; a_url: string | null; b_url: string | null }

export default function LinkReview() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Item[] | null>(null), [state, setState] = useState<"ok" | "forbidden" | "error">("ok");
  const load = useCallback(() => {
    fetch("/api/links/pending").then(async (r) => { if (r.status === 403) return setState("forbidden"); if (!r.ok) throw new Error(); setItems((await r.json()).items); }).catch(() => setState("error"));
  }, []);
  useEffect(load, [load]);
  const act = async (kind: "approve" | "reject", it: Item) => {
    const r = await fetch(`/api/links/${kind}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: it.a, b: it.b }) });
    if (r.ok) setItems((p) => (p ?? []).filter((x) => !(x.a === it.a && x.b === it.b))); else setState("error");
  };
  if (state === "forbidden") return <p role="alert">{t("links.forbidden")}</p>;
  if (state === "error") return <p role="alert">{t("analytics.error")}</p>;
  const side = (title: string | null, date: string | null, url: string | null) => (
    <div className="min-w-0 flex-1"><div className="font-semibold">{title ?? "—"}</div><div className="text-sm text-muted">{date?.slice(0, 10)}</div>
      {url && <a className="text-sm underline" href={url} target="_blank" rel="noopener noreferrer">{t("alerts.open")}</a>}</div>);
  return (
    <div>
      <h1 className="text-2xl font-bold">{t("links.title")}</h1>
      <p className="mt-1 text-sm text-muted">{t("links.lead")}</p>
      {items && items.length === 0 && <p className="mt-4 text-muted">{t("links.empty")}</p>}
      <ul className="mt-4 space-y-3">
        {items?.map((it) => (
          <li key={it.a + it.b} className="rounded-md border border-border bg-surface p-3">
            <div className="flex flex-col gap-3 md:flex-row">{side(it.a_title, it.a_published, it.a_url)}{side(it.b_title, it.b_published, it.b_url)}</div>
            <p className="mt-2 text-sm">{t("links.score", { score: Math.round(it.score * 100) })} · {it.evidence.join(", ")}</p>
            <div className="mt-2 flex gap-2">
              <button className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-on-brand" onClick={() => act("approve", it)}>{t("links.approve")}</button>
              <button className="rounded-md border border-border px-3 py-1.5 text-sm" onClick={() => act("reject", it)}>{t("links.reject")}</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
