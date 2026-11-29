# AGENTS.md

Contract: `docs/architecture.md`. Do not start work that contradicts it; update it first.

- Product name is always "BidRadar Europe". Canonical domain https://www.bidradar-europe.com.
- Never overwrite working code without reason. Keep docs consistent with code.
- Web: `npm run build` and `npm run typecheck` must pass. Colours come from CSS tokens only.
- All user-facing text goes through i18next (`apps/web/src/i18n`). Original notice text is never replaced by translations.
- Workers stay thin. Only Workers touch D1. The engine is deterministic and versioned (`ruleset_version`).
- Never bypass authentication, CAPTCHA or access controls of a data source; respect robots.txt and licences.
- Engine: `cd services/engine && pip install -r requirements.txt && pytest`.
