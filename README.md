# BidRadar Europe

Discover opportunities. Win contracts.

European procurement intelligence platform at https://www.bidradar-europe.com

Status: architecture and brand phase. No application code yet.

- `docs/architecture.md` — Cloudflare-first architecture, deployment requirements, design system, i18n and routing (exported from the working document; open decisions are listed in its summary)
- `brand/` — logo set as SVG (primary horizontal, compact, icon, app icon, favicon; dark and light) plus PNG exports for app icon and favicon fallbacks
- `scripts/brand/` — scripts that generate the logos (needs `fonttools` and `@fontsource/inter`) and check palette contrast

## Development

- `npm install && npm run dev` starts the web app; `npm run build` builds `apps/web/dist`.
- `workers/api`: API gateway Worker (`npx wrangler dev`).
- `services/engine`: Python engine (`pip install -r requirements.txt && pytest`).

### Deploying the site to Cloudflare

The root `wrangler.jsonc` serves `apps/web/dist` as static assets with single-page-app fallback. In Workers Builds (or Pages with a deploy command) use build command `npm run build` and deploy command `npx wrangler deploy`, root directory = repository root. The API Worker is deployed separately: `npm run deploy -w workers/api`.
