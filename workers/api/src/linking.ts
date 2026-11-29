import type { Env } from "./index";
import { sign } from "./hmac";

const BATCH = 150;

/** Link recent unlinked notices against others from the same buyers. Engine decides; Worker applies. */
export async function linkNew(env: Env): Promise<{ clusters: number; review: number }> {
  const fresh = (await env.DB.prepare("SELECT id, buyer_name, country FROM notices WHERE cluster_id IS NULL AND buyer_name IS NOT NULL ORDER BY published_at DESC LIMIT ?1")
    .bind(BATCH).all<{ id: string; buyer_name: string; country: string | null }>()).results;
  if (!fresh.length) return { clusters: 0, review: 0 };
  const buyers = [...new Set(fresh.map((n) => n.buyer_name))].slice(0, 30);
  const rows = (await env.DB.prepare(`SELECT id, source_id, source_record_id, cluster_id, notice_type, country, buyer_name, title, cpv, published_at, estimated_value_minor
      FROM notices WHERE buyer_name IN (${buyers.map((_, i) => `?${i + 1}`).join(",")}) LIMIT 400`).bind(...buyers).all<any>()).results
    .map((n) => ({ ...n, cpv: JSON.parse(n.cpv) }));
  const body = JSON.stringify({ notices: rows });
  const ts = String(Date.now() / 1000);
  const headers: Record<string, string> = { "content-type": "application/json", "x-timestamp": ts, "x-signature": await sign(env.ENGINE_HMAC_SECRET, ts, body) };
  if (env.CF_ACCESS_CLIENT_ID) { headers["CF-Access-Client-Id"] = env.CF_ACCESS_CLIENT_ID; headers["CF-Access-Client-Secret"] = env.CF_ACCESS_CLIENT_SECRET ?? ""; }
  const res = await fetch(new URL("/v1/link", env.ENGINE_URL), { method: "POST", headers, body });
  if (!res.ok) throw new Error(`engine ${res.status}`);
  const out = (await res.json()) as { ruleset_version: string; clusters: { cluster_id: string; members: string[] }[]; review: { a: string; b: string; score: number; evidence: string[] }[] };
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];
  for (const c of out.clusters) {
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO clusters (id, created_at) VALUES (?1, ?2)").bind(c.cluster_id, now));
    for (const m of c.members) stmts.push(env.DB.prepare("UPDATE notices SET cluster_id = ?1 WHERE id = ?2").bind(c.cluster_id, m));
  }
  for (const r of out.review) {
    const [a, b] = r.a < r.b ? [r.a, r.b] : [r.b, r.a];
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO link_decisions (a, b, score, band, evidence, ruleset_version, created_at) VALUES (?1,?2,?3,'review',?4,?5,?6)")
      .bind(a, b, r.score, JSON.stringify(r.evidence), out.ruleset_version, now));
  }
  for (let i = 0; i < stmts.length; i += 40) await env.DB.batch(stmts.slice(i, i + 40));
  return { clusters: out.clusters.length, review: out.review.length };
}
