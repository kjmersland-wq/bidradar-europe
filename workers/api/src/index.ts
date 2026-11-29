// Thin gateway: authenticate, validate, route. Heavy work lives in the Python engine.
import { sign } from "./hmac";
import { NoticeRow, listNotices, upsertNotices } from "./repo";
import { currentUser, finishLogin, logout, originOk, startLogin, verifyTurnstile } from "./auth";

export interface Env {
  DB: D1Database;
  ENGINE_URL: string;
  ENGINE_HMAC_SECRET: string;
  SITE_URL: string;
  SESSION_SECRET: string;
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
  async scheduled(_ev: ScheduledController, env: Env): Promise<void> {
    const due = await env.DB.prepare("SELECT id FROM sources WHERE status IN ('beta','production','in_development')").all<{ id: string }>();
    for (const s of due.results) {
      try { await syncSource(env, s.id); } catch (e) { console.error("sync failed", s.id, String(e)); }
    }
  },
} satisfies ExportedHandler<Env>;
