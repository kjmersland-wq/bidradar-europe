// Thin gateway: authenticate, validate, route. Heavy work lives in the Python engine.
import { sign } from "./hmac";
import { NoticeRow, getNotice, listNotices, topBuyers, topSuppliers, upsertNotices } from "./repo";
import { detach, pendingReviews, resolve } from "./review";
import { linkNew } from "./linking";
import { deadlineWatch, listAlerts, markRead } from "./alerts";
import { getProfile, parseProfile, saveProfile, scoreNotices } from "./profile";
import { currentUser, finishLogin, logout, originOk, startLogin, verifyTurnstile } from "./auth";

export interface Env {
  DB: D1Database;
  ENGINE_URL: string;
  ENGINE_HMAC_SECRET: string;
  SITE_URL: string;
  SESSION_SECRET: string;
  ALLOWED_EMAILS?: string;
  TURNSTILE_SECRET?: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  MICROSOFT_CLIENT_ID: string;
  MICROSOFT_CLIENT_SECRET: string;
  CF_ACCESS_CLIENT_ID?: string;
  CF_ACCESS_CLIENT_SECRET?: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function syncSource(env: Env, sourceId: string): Promise<{ upserted: number; quarantined: number }> {
  const state = await env.DB.prepare("SELECT cursor FROM sources WHERE id = ?1").bind(sourceId).first<{ cursor: string | null }>();
  const ts = String(Date.now() / 1000);
  const url = new URL(`/v1/sync/${sourceId}`, env.ENGINE_URL);
  if (state?.cursor) url.searchParams.set("cursor", state.cursor);
  const headers: Record<string, string> = { "x-timestamp": ts, "x-signature": await sign(env.ENGINE_HMAC_SECRET, ts, "") };
  if (env.CF_ACCESS_CLIENT_ID) { headers["CF-Access-Client-Id"] = env.CF_ACCESS_CLIENT_ID; headers["CF-Access-Client-Secret"] = env.CF_ACCESS_CLIENT_SECRET ?? ""; }
  const res = await fetch(url, { method: "POST", headers });
  if (!res.ok) throw new Error(`engine ${res.status}`);
  const out = (await res.json()) as { notices: NoticeRow[]; quarantined: unknown[]; next_cursor: string | null };
  const upserted = await upsertNotices(env.DB, out.notices);
  await env.DB.prepare("UPDATE sources SET cursor = ?2, last_success_at = ?3 WHERE id = ?1")
    .bind(sourceId, out.next_cursor, new Date().toISOString()).run();
  try { await linkNew(env); } catch (e) { console.error("linking failed", String(e)); } // never fails the sync
  return { upserted, quarantined: out.quarantined.length };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/health") return json({ status: "ok", service: "bidradar-api" });
    if (!originOk(req, env)) return json({ error: "bad_origin" }, 403);
    const m = url.pathname.match(/^\/api\/auth\/(google|microsoft)(\/callback)?$/);
    if (m) return m[2] ? finishLogin(req, env, m[1]) : startLogin(req, env, m[1]);
    if (url.pathname === "/api/auth/me") { const u = await currentUser(req, env); return u ? json(u) : json({ error: "unauthenticated" }, 401); }
    const an = url.pathname.match(/^\/api\/analytics\/(buyers|competitors)$/);
    if (an) {
      if (!(await currentUser(req, env))) return json({ error: "unauthenticated" }, 401);
      const g = (k: string) => url.searchParams.get(k) ?? undefined;
      const f = { country: g("country")?.slice(0, 2), cpv: g("cpv")?.slice(0, 8), since: g("since")?.slice(0, 10) };
      return json({ items: an[1] === "buyers" ? await topBuyers(env.DB, f) : await topSuppliers(env.DB, f) });
    }
    if (url.pathname.startsWith("/api/links")) {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      if (!u.is_admin) return json({ error: "forbidden" }, 403);
      if (url.pathname === "/api/links/pending" && req.method === "GET") return json({ items: await pendingReviews(env) });
      const b = (await req.json().catch(() => ({}))) as { a?: string; b?: string; notice_id?: string };
      if (url.pathname === "/api/links/approve" || url.pathname === "/api/links/reject") {
        if (!b.a || !b.b) return json({ error: "bad_request" }, 400);
        const [a, c] = b.a < b.b ? [b.a, b.b] : [b.b, b.a];
        return (await resolve(env, u.id, a, c, url.pathname.endsWith("approve"))) ? new Response(null, { status: 204 }) : json({ error: "not_found" }, 404);
      }
      if (url.pathname === "/api/links/detach" && b.notice_id) return (await detach(env, u.id, b.notice_id)) ? new Response(null, { status: 204 }) : json({ error: "not_clustered" }, 404);
      return json({ error: "not_found" }, 404);
    }
    if (url.pathname === "/api/alerts") {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      return json({ items: await listAlerts(env, u.id) });
    }
    const ar = url.pathname.match(/^\/api\/alerts\/([\w-]+)\/read$/);
    if (ar && req.method === "POST") {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      await markRead(env, u.id, ar[1]); return new Response(null, { status: 204 });
    }
    if (url.pathname === "/api/profile") {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      if (req.method === "PUT") { await saveProfile(env, u.id, parseProfile((await req.json().catch(() => ({}))) as Record<string, unknown>)); }
      return json(await getProfile(env, u.id));
    }
    if (url.pathname === "/api/matches" && req.method === "GET") {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      const profile = await getProfile(env, u.id);
      const page = await listNotices(env.DB, { country: profile.countries.length === 1 ? profile.countries[0] : undefined, limit: 100 });
      const ids = page.items.map((n) => n.id);
      const full = ids.length ? (await env.DB.prepare(`SELECT id, cpv, country, title, deadline_at, estimated_value_minor FROM notices WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(",")})`).bind(...ids).all<any>()).results : [];
      try {
        const scored = await scoreNotices(env, profile, full.map((n) => ({ ...n, cpv: JSON.parse(n.cpv) })));
        const byId = new Map(scored.results.map((r) => [r.id, r]));
        const items = page.items.map((n) => ({ ...n, match: byId.get(n.id) })).filter((n) => n.match && !n.match.excluded && n.match.score > 0)
          .sort((a, b) => b.match!.score - a.match!.score || (a.id < b.id ? 1 : -1));
        return json({ ruleset_version: scored.ruleset_version, items });
      } catch { return json({ error: "engine_unavailable" }, 502); }
    }
    const nd = url.pathname.match(/^\/api\/notices\/([\w-]+)$/);
    if (nd && req.method === "GET") {
      const u = await currentUser(req, env); if (!u) return json({ error: "unauthenticated" }, 401);
      const n = await getNotice(env.DB, nd[1]); if (!n) return json({ error: "not_found" }, 404);
      let match: unknown = null;
      try { const r = await scoreNotices(env, await getProfile(env, u.id), [n]); match = r.results[0] ? { ...r.results[0], ruleset_version: r.ruleset_version } : null; } catch { /* brief still works without a score */ }
      return json({ notice: n, match });
    }
    if (url.pathname === "/api/notices" && req.method === "GET") {
      if (!(await currentUser(req, env))) return json({ error: "unauthenticated" }, 401);
      const g = (k: string) => url.searchParams.get(k) ?? undefined;
      return json(await listNotices(env.DB, { q: g("q")?.slice(0, 100), country: g("country")?.slice(0, 2), cpv: g("cpv")?.slice(0, 8),
        cursor: g("cursor")?.slice(0, 80), limit: Number(g("limit")) || undefined }));
    }
    if (url.pathname === "/api/auth/turnstile" && req.method === "POST") return verifyTurnstile(req, env);
    if (url.pathname === "/api/auth/logout" && req.method === "POST") return logout(req, env);
    return json({ error: "not_found" }, 404);
  },
  // Cron "sync-scheduler": isolate sources so one failure never stops the others.
  async scheduled(ev: ScheduledController, env: Env): Promise<void> {
    if (ev.cron === "0 * * * *") { try { await deadlineWatch(env); } catch (e) { console.error("deadline-watch failed", String(e)); } return; }
    const due = await env.DB.prepare("SELECT id FROM sources WHERE status IN ('beta','production','in_development')").all<{ id: string }>();
    for (const s of due.results) {
      try { await syncSource(env, s.id); } catch (e) { console.error("sync failed", s.id, String(e)); }
    }
  },
} satisfies ExportedHandler<Env>;
