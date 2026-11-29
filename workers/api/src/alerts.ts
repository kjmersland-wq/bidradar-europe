import type { Env } from "./index";
import { getProfile, scoreNotices } from "./profile";

const MIN_SCORE = 40;      // alert threshold on the deterministic fit score
const WINDOW_DAYS = 7;
const MAX_USERS_PER_RUN = 50;

/** Cron "deadline-watch": alert each user once per notice when a good match is close to its deadline. */
export async function deadlineWatch(env: Env, now = new Date()): Promise<number> {
  const until = new Date(now.getTime() + WINDOW_DAYS * 864e5).toISOString();
  const soon = (await env.DB.prepare(
    "SELECT id, cpv, country, title, deadline_at, estimated_value_minor FROM notices WHERE deadline_at > ?1 AND deadline_at <= ?2 LIMIT 200")
    .bind(now.toISOString(), until).all<any>()).results.map((n) => ({ ...n, cpv: JSON.parse(n.cpv) }));
  if (!soon.length) return 0;
  const users = (await env.DB.prepare("SELECT user_id FROM profiles ORDER BY updated_at DESC LIMIT ?1").bind(MAX_USERS_PER_RUN).all<{ user_id: string }>()).results;
  let created = 0;
  for (const { user_id } of users) {
    try {
      const profile = await getProfile(env, user_id);
      const res = await scoreNotices(env, profile, soon);
      const stmt = env.DB.prepare(`INSERT OR IGNORE INTO alerts (id, user_id, notice_id, kind, score, reasons, ruleset_version, created_at)
        VALUES (?1,?2,?3,'deadline_soon',?4,?5,?6,?7)`);
      const batch = res.results.filter((r) => !r.excluded && r.score >= MIN_SCORE)
        .map((r) => stmt.bind(crypto.randomUUID(), user_id, r.id, r.score, JSON.stringify(r.reasons), res.ruleset_version, now.toISOString()));
      for (let i = 0; i < batch.length; i += 40) { const out = await env.DB.batch(batch.slice(i, i + 40)); created += out.reduce((a, o) => a + (o.meta.changes ?? 0), 0); }
    } catch (e) { console.error("deadline-watch failed for user", user_id, String(e)); } // isolate users
  }
  return created;
}

export async function listAlerts(env: Env, userId: string) {
  return (await env.DB.prepare(`SELECT a.id, a.score, a.reasons, a.created_at, a.read_at, n.title, n.buyer_name, n.deadline_at, n.source_url
    FROM alerts a JOIN notices n ON n.id = a.notice_id WHERE a.user_id = ?1 ORDER BY a.created_at DESC LIMIT 50`).bind(userId).all<any>())
    .results.map((a) => ({ ...a, reasons: JSON.parse(a.reasons) }));
}

export const markRead = (env: Env, userId: string, id: string) =>
  env.DB.prepare("UPDATE alerts SET read_at = ?3 WHERE id = ?1 AND user_id = ?2 AND read_at IS NULL").bind(id, userId, new Date().toISOString()).run();
