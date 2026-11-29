// Thin gateway: authenticate, validate, route. Heavy work lives in the Python engine.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/health") return json({ status: "ok", service: "bidradar-api" });
    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler;
