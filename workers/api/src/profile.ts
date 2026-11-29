import type { Env } from "./index";
import { sign } from "./hmac";

export interface Profile { company_name: string | null; cpv: string[]; countries: string[]; keywords: string[]; min_value_minor: number | null; max_value_minor: number | null }
const arr = (v: unknown, max: number, re: RegExp) => (Array.isArray(v) ? v : []).map(String).map((s) => s.trim()).filter((s) => re.test(s)).slice(0, max);
const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

export function parseProfile(b: Record<string, unknown>): Profile {
  return { company_name: typeof b.company_name === "string" ? b.company_name.slice(0, 120) : null,
    cpv: arr(b.cpv, 50, /^\d{2,8}$/), countries: arr(b.countries, 40, /^[A-Za-z]{2}$/).map((c) => c.toUpperCase()),
    keywords: arr(b.keywords, 30, /^.{1,40}$/), min_value_minor: num(b.min_value_minor), max_value_minor: num(b.max_value_minor) };
}

export async function getProfile(env: Env, userId: string): Promise<Profile> {
  const r = await env.DB.prepare("SELECT * FROM profiles WHERE user_id = ?1").bind(userId).first<Record<string, any>>();
  if (!r) return { company_name: null, cpv: [], countries: [], keywords: [], min_value_minor: null, max_value_minor: null };
  return { company_name: r.company_name, cpv: JSON.parse(r.cpv), countries: JSON.parse(r.countries), keywords: JSON.parse(r.keywords),
    min_value_minor: r.min_value_minor, max_value_minor: r.max_value_minor };
}

export async function saveProfile(env: Env, userId: string, p: Profile): Promise<void> {
  await env.DB.prepare(`INSERT INTO profiles (user_id, company_name, cpv, countries, keywords, min_value_minor, max_value_minor, updated_at)
    VALUES (?1,?2,?3,?4,?5,?6,?7,?8) ON CONFLICT(user_id) DO UPDATE SET company_name=excluded.company_name, cpv=excluded.cpv,
    countries=excluded.countries, keywords=excluded.keywords, min_value_minor=excluded.min_value_minor, max_value_minor=excluded.max_value_minor, updated_at=excluded.updated_at`)
    .bind(userId, p.company_name, JSON.stringify(p.cpv), JSON.stringify(p.countries), JSON.stringify(p.keywords), p.min_value_minor, p.max_value_minor, new Date().toISOString()).run();
}

export async function scoreNotices(env: Env, profile: Profile, notices: Record<string, unknown>[]) {
  const body = JSON.stringify({ profile, notices });
  const ts = String(Date.now() / 1000);
  const headers: Record<string, string> = { "content-type": "application/json", "x-timestamp": ts, "x-signature": await sign(env.ENGINE_HMAC_SECRET, ts, body) };
  if (env.CF_ACCESS_CLIENT_ID) { headers["CF-Access-Client-Id"] = env.CF_ACCESS_CLIENT_ID; headers["CF-Access-Client-Secret"] = env.CF_ACCESS_CLIENT_SECRET ?? ""; }
  const r = await fetch(new URL("/v1/score", env.ENGINE_URL), { method: "POST", headers, body });
  if (!r.ok) throw new Error(`engine ${r.status}`);
  return (await r.json()) as { ruleset_version: string; results: { id: string; score: number; excluded: boolean; reasons: string[] }[] };
}
