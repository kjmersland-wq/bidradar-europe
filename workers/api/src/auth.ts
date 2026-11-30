// OIDC sign-in (Google, Microsoft), sessions as hashed tokens in D1. Behind a provider interface.
import { sign } from "./hmac";
import type { Env } from "./index";

interface Provider { auth: string; token: string; userinfo: string; scope: string; idVar: keyof Env; secretVar: keyof Env }
const PROVIDERS: Record<string, Provider> = {
  google: { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token",
    userinfo: "https://openidconnect.googleapis.com/v1/userinfo", scope: "openid email profile", idVar: "GOOGLE_CLIENT_ID", secretVar: "GOOGLE_CLIENT_SECRET" },
  microsoft: { auth: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    userinfo: "https://graph.microsoft.com/oidc/userinfo", scope: "openid email profile", idVar: "MICROSOFT_CLIENT_ID", secretVar: "MICROSOFT_CLIENT_SECRET" },
};
const SESSION_DAYS = 14;
/** Private deployment: only emails in ALLOWED_EMAILS (comma-separated) may sign in. Unset means nobody can. */
export const isAllowed = (env: Env, email: string) =>
  (env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const sha256hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const cookie = (name: string, val: string, maxAge: number) => `${name}=${val}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
const getCookie = (req: Request, name: string) => req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(name + "="))?.slice(name.length + 1);
const redirect = (to: string, ...setCookies: string[]) => {
  const h = new Headers({ location: to }); setCookies.forEach((c) => h.append("set-cookie", c));
  return new Response(null, { status: 302, headers: h });
};

/** Registration is gated by Turnstile: the page posts the widget token, we verify it and set a short cookie. */
export async function verifyTurnstile(req: Request, env: Env): Promise<Response> {
  if (!env.TURNSTILE_SECRET) return new Response(JSON.stringify({ error: "turnstile_not_configured" }), { status: 503 });
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };
  if (!token) return new Response(JSON.stringify({ error: "missing_token" }), { status: 400 });
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST",
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: req.headers.get("cf-connecting-ip") ?? "" }) });
  const ok = r.ok && ((await r.json()) as { success?: boolean }).success === true;
  if (!ok) return new Response(JSON.stringify({ error: "turnstile_failed" }), { status: 403 });
  const exp = String(Math.floor(Date.now() / 1000) + 600);
  return new Response(null, { status: 204, headers: { "set-cookie": cookie("reg_ok", `${exp}.${await sign(env.SESSION_SECRET, "reg", exp)}`, 600) } });
}
async function regOk(req: Request, env: Env) {
  const [exp, mac] = (getCookie(req, "reg_ok") ?? "").split(".");
  return !!exp && Number(exp) > Date.now() / 1000 && mac === (await sign(env.SESSION_SECRET, "reg", exp));
}

export async function startLogin(req: Request, env: Env, name: string): Promise<Response> {
  const p = PROVIDERS[name]; if (!p) return new Response("unknown provider", { status: 404 });
  if (new URL(req.url).searchParams.get("register") === "1" && !(await regOk(req, env))) return redirect("/register?error=turnstile");
  const state = rand(24), verifier = rand(48);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const payload = `${name}.${state}.${verifier}`;
  const mac = await sign(env.SESSION_SECRET, "oauth", payload);
  const u = new URL(p.auth);
  u.search = new URLSearchParams({ client_id: String(env[p.idVar]), redirect_uri: `${env.SITE_URL}/api/auth/${name}/callback`,
    response_type: "code", scope: p.scope, state, code_challenge: challenge, code_challenge_method: "S256" }).toString();
  return redirect(u.toString(), cookie("oauth", `${payload}.${mac}`, 600));
}

export async function finishLogin(req: Request, env: Env, name: string): Promise<Response> {
  const p = PROVIDERS[name]; if (!p) return new Response("unknown provider", { status: 404 });
  const url = new URL(req.url);
  const raw = getCookie(req, "oauth")?.split(".");
  if (!raw || raw.length !== 4) return redirect("/login?error=state");
  const [prov, state, verifier, mac] = raw;
  if (prov !== name || state !== url.searchParams.get("state") || mac !== (await sign(env.SESSION_SECRET, "oauth", `${prov}.${state}.${verifier}`)))
    return redirect("/login?error=state");
  const code = url.searchParams.get("code"); if (!code) return redirect("/login?error=denied");
  const tok = await fetch(p.token, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: `${env.SITE_URL}/api/auth/${name}/callback`,
      client_id: String(env[p.idVar]), client_secret: String(env[p.secretVar]), code_verifier: verifier }) });
  if (!tok.ok) return redirect("/login?error=token");
  const { access_token } = (await tok.json()) as { access_token: string };
  const info = (await (await fetch(p.userinfo, { headers: { authorization: `Bearer ${access_token}` } })).json()) as { email?: string; email_verified?: boolean };
  if (!info.email || (name === "google" && info.email_verified !== true)) return redirect("/login?error=email");
  const email = info.email.toLowerCase();
  if (!isAllowed(env, email)) return redirect("/login?error=not_allowed");
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO users (id, email, provider, created_at, is_admin) VALUES (?1,?2,?3,?4,1) ON CONFLICT(email) DO UPDATE SET is_admin = 1")
    .bind(crypto.randomUUID(), email, name, now).run();
  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?1").bind(email).first<{ id: string }>();
  const token = rand(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1,?2,?3)")
    .bind(await sha256hex(token), user!.id, new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()).run();
  return redirect("/app", cookie("__Host-session", token, SESSION_DAYS * 86400), cookie("oauth", "", 0));
}

export async function currentUser(req: Request, env: Env): Promise<{ id: string; email: string; is_admin: number } | null> {
  const t = getCookie(req, "__Host-session"); if (!t) return null;
  const u = await env.DB.prepare("SELECT u.id, u.email, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2")
    .bind(await sha256hex(t), new Date().toISOString()).first<{ id: string; email: string; is_admin: number }>();
  return u && isAllowed(env, u.email) ? u : null;
}

export async function logout(req: Request, env: Env): Promise<Response> {
  const t = getCookie(req, "__Host-session");
  if (t) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(await sha256hex(t)).run();
  return new Response(null, { status: 204, headers: { "set-cookie": cookie("__Host-session", "", 0) } });
}

/** State-changing requests must come from our own origin. */
export const originOk = (req: Request, env: Env) => ["GET", "HEAD"].includes(req.method) || req.headers.get("origin") === env.SITE_URL;
