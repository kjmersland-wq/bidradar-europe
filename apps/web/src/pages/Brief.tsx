import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

interface Notice { id: string; title: string | null; buyer_name: string | null; country: string | null; notice_type: string | null; cpv: string[]; estimated_value_minor: number | null; currency: string | null;
  published_at: string | null; deadline_at: string | null; source_url: string | null; source_id: string; awarded_supplier: string | null; awarded_value_minor: number | null;
  history: { id: string; notice_type: string | null; published_at: string | null; source_url: string | null }[]; buyer_procurements: number | null }
interface Match { score: number; reasons: string[]; ruleset_version: string; excluded: boolean }

export default function Brief() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [d, setD] = useState<{ notice: Notice; match: Match | null } | null>(null), [err, setErr] = useState(false);
  useEffect(() => { fetch(`/api/notices/${id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setErr(true)); }, [id]);
  if (err) return <p role="alert">{t("brief.error")}</p>;
  if (!d) return <p role="status" className="text-muted">…</p>;
  const { notice: n, match } = d;
  const money = (v: number | null) => (v == null ? t("brief.notStated") : `${(v / 100).toLocaleString()} ${n.currency ?? ""}`.trim());
  const rows: [string, string][] = [
    [t("brief.buyer"), n.buyer_name ?? t("brief.notStated")], [t("opp.country"), n.country ?? t("brief.notStated")],
    [t("brief.type"), n.notice_type ?? t("brief.notStated")], [t("brief.cpv"), n.cpv.join(", ") || t("brief.notStated")],
    [t("brief.published"), n.published_at?.slice(0, 10) ?? t("brief.notStated")], [t("opp.deadline"), n.deadline_at?.slice(0, 10) ?? t("brief.notStated")],
    [t("brief.value"), money(n.estimated_value_minor)], [t("brief.source"), n.source_id]];
  if (n.awarded_supplier) rows.push([t("brief.awardedTo"), `${n.awarded_supplier} (${money(n.awarded_value_minor)})`]);
  return (
    <article className="brief max-w-3xl">
      <div className="no-print mb-4"><button className="rounded-md bg-brand px-4 py-2 font-semibold text-on-brand" onClick={() => window.print()}>{t("brief.print")}</button></div>
      <header className="mb-4 border-b border-border pb-3">
        <img src="/bidradar-europe-logo-horizontal-light.svg" alt="BidRadar Europe" width={134} height={40} className="mb-3 h-10 w-auto" />
        <h1 className="text-2xl font-bold">{n.title ?? n.id}</h1>
        <p className="text-sm text-muted">{t("brief.generated", { date: new Date().toISOString().slice(0, 10) })}</p>
      </header>
      {match && !match.excluded && (
        <section className="mb-4"><h2 className="text-lg font-semibold">{t("match.score", { score: match.score })}</h2>
          <ul className="list-disc pl-5 text-sm">{match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="text-xs text-muted">{t("brief.ruleset", { v: match.ruleset_version })}</p></section>)}
      <table className="w-full text-left text-sm"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row" className="w-40 border-b border-border py-1 pr-2 align-top">{k}</th><td className="border-b border-border py-1">{v}</td></tr>)}</tbody></table>
      {n.buyer_procurements != null && <p className="mt-4 text-sm">{t("brief.buyerHistory", { count: n.buyer_procurements })}</p>}
      {n.history.length > 0 && <section className="mt-4"><h2 className="text-lg font-semibold">{t("brief.history")}</h2>
        <ul className="list-disc pl-5 text-sm">{n.history.map((h) => <li key={h.id}>{[h.published_at?.slice(0, 10), h.notice_type].filter(Boolean).join(" · ")}</li>)}</ul></section>}
      {n.source_url && <p className="mt-4 break-all text-sm">{t("brief.original")}: <a className="underline" href={n.source_url} target="_blank" rel="noopener noreferrer">{n.source_url}</a></p>}
    </article>
  );
}
