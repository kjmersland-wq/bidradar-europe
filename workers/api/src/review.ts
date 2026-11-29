import type { Env } from "./index";

const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function pendingReviews(env: Env) {
  const rows = (await env.DB.prepare(`SELECT d.a, d.b, d.score, d.evidence, d.ruleset_version,
      x.title AS a_title, x.buyer_name AS a_buyer, x.published_at AS a_published, x.source_url AS a_url,
      y.title AS b_title, y.published_at AS b_published, y.source_url AS b_url
    FROM link_decisions d JOIN notices x ON x.id = d.a JOIN notices y ON y.id = d.b
    WHERE d.band = 'review' AND d.resolution IS NULL ORDER BY d.score DESC, d.a LIMIT 50`).all<any>()).results;
  return rows.map((r) => ({ ...r, evidence: JSON.parse(r.evidence) }));
}

/** Approve merges both notices into one cluster (reusing an existing id); reject keeps them apart and is remembered. */
export async function resolve(env: Env, userId: string, a: string, b: string, approve: boolean): Promise<boolean> {
  const now = new Date().toISOString();
  const d = await env.DB.prepare("SELECT 1 AS x FROM link_decisions WHERE a = ?1 AND b = ?2 AND resolution IS NULL").bind(a, b).first();
  if (!d) return false;
  const stmts = [env.DB.prepare("UPDATE link_decisions SET resolution = ?3, resolved_by = ?4, resolved_at = ?5 WHERE a = ?1 AND b = ?2")
    .bind(a, b, approve ? "approved" : "rejected", userId, now)];
  if (approve) {
    const rows = (await env.DB.prepare("SELECT id, cluster_id, published_at FROM notices WHERE id IN (?1, ?2)").bind(a, b).all<any>()).results;
    let cid = rows.find((r) => r.cluster_id)?.cluster_id as string | undefined;
    if (!cid) {
      const first = [...rows].sort((p, q) => ((p.published_at ?? "9999") + p.id).localeCompare((q.published_at ?? "9999") + q.id))[0];
      cid = "c_" + (await sha(first.id)).slice(0, 20);
      stmts.push(env.DB.prepare("INSERT OR IGNORE INTO clusters (id, created_at) VALUES (?1, ?2)").bind(cid, now));
    }
    stmts.push(env.DB.prepare("UPDATE notices SET cluster_id = ?1 WHERE id IN (?2, ?3)").bind(cid, a, b));
  }
  await env.DB.batch(stmts);
  return true;
}

/** Reverse a link: take one notice out of its cluster, and remember the decision so it is not re-proposed. */
export async function detach(env: Env, userId: string, noticeId: string): Promise<boolean> {
  const r = await env.DB.prepare("SELECT cluster_id FROM notices WHERE id = ?1").bind(noticeId).first<{ cluster_id: string | null }>();
  if (!r?.cluster_id) return false;
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE notices SET cluster_id = NULL WHERE id = ?1").bind(noticeId),
    env.DB.prepare(`INSERT INTO link_decisions (a, b, score, band, evidence, ruleset_version, created_at, resolution, resolved_by, resolved_at)
      SELECT CASE WHEN ?1 < id THEN ?1 ELSE id END, CASE WHEN ?1 < id THEN id ELSE ?1 END, 0, 'review', '["manual detach"]', 'manual', ?2, 'rejected', ?3, ?2
      FROM notices WHERE cluster_id = ?4 AND id <> ?1
      ON CONFLICT(a, b) DO UPDATE SET resolution = 'rejected', resolved_by = excluded.resolved_by, resolved_at = excluded.resolved_at`).bind(noticeId, now, userId, r.cluster_id),
  ]);
  return true;
}
