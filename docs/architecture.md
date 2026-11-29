# BidRadar Europe – Cloudflare-First Architecture & Deployment Requirements

Nov 29, 2026 · @Kjell Mersland

## Summary and decisions needing sign-off

BidRadar Europe runs entirely on Cloudflare except the Python intelligence engine, which stays an independent FastAPI service reached only through the Workers API gateway. Pages serves the React app, Workers hold the API and edge logic, D1 stores relational data behind repository interfaces, R2 holds documents, and Queues plus Cron Triggers drive ingestion. No core feature depends on a paid external service.

**Design principles**

1. Cloudflare-first: every component that can run on Cloudflare does, except the Python engine.
2. Workers stay thin: they authenticate, validate, route, enqueue and read or write data. Heavy parsing and analytics go to Python.
3. One data door: only Workers touch D1. Python never holds database credentials.
4. Portable by construction: D1 is hidden behind repository interfaces and a portable SQL subset, so PostgreSQL is an adapter swap, not a rewrite.
5. Free-tier first: the MVP must fit Cloudflare's free limits, with the paid upgrade path documented rather than assumed.

**Five decisions to confirm before implementation**

| # | Decision | Recommendation | Why it matters |
| --- | --- | --- | --- |
| 1 | Where FastAPI runs | A machine you control (or a free-tier VM) exposed through Cloudflare Tunnel; move to Cloudflare Containers later | Workers cannot host it, and I found no free Cloudflare-hosted option for a Python container. Verify Containers pricing when you reach that step. |
| 2 | Workers plan | Start on Free, design for 10 ms CPU per invocation, budget $5/month for Workers Paid if ingestion or auth hashing needs more | Free allows 10 ms CPU per request and per cron run. Paid defaults to 30 s and goes up to 5 min. |
| 3 | How much TED history lives in D1 | Last 24 months of normalized metadata in D1; raw notices in R2; older years as separate yearly D1 databases or R2 only | Free D1 is capped at 500 MB per database, 5 GB per account and 10 databases. |
| 4 | Authentication provider | Superseded: in-app sign-in with Google and Microsoft, as set out under Site structure, routing and authentication | Self-service registration needs real accounts, and password hashing is CPU-heavy on a 10 ms budget, so launch with OIDC sign-in. |
| 5 | Cloudflare account and payment method | Create the account with a payment method on file even if you stay on free tiers | R2 and some plans may require one. Spend stays at zero unless you exceed free allowances. |

## Official name, domain and tagline

These identifiers are fixed and used consistently across the product, the code and this document.

| Item | Value | Rule |
| --- | --- | --- |
| Product name | BidRadar Europe | Written in full in titles, metadata, legal text and headings. "BidRadar" alone appears only where the logo's wordmark already shows "Europe" beneath it |
| Official and canonical domain | `https://www.bidradar-europe.com` | Every canonical URL, sitemap entry, Open Graph link, production link and piece of branding uses this exact origin |
| Tagline | Discover opportunities. Win contracts. | English is canonical; each language gets a reviewed translation |
| Technical slug | `bidradar-europe` | Repository, package scope and every Cloudflare resource name |

**How the domain is used**

| Hostname | Purpose |
| --- | --- |
| `www.bidradar-europe.com` | The canonical site: marketing pages and app on Pages, with `/api/*` reaching the gateway Worker |
| `bidradar-europe.com` (apex) | Permanent 301 redirect to `https://www.bidradar-europe.com`, preserving path and query string. Serves no content |
| `engine.bidradar-europe.com` | Cloudflare Tunnel hostname for the Python engine, protected by an Access service token and never linked or indexed |
| `*.pages.dev` | Preview deployments for pull requests, marked `noindex` |

- **Canonical everywhere.** The canonical tags, `hreflang` links, sitemap and `robots.txt` references, Open Graph and structured data, OIDC redirect addresses, Turnstile hostname list and Content-Security-Policy all use `https://www.bidradar-europe.com`.
- **Apex redirect.** The apex needs a proxied DNS record and a Cloudflare redirect rule that sends every request to the same path on the www host with status 301. Confirm the redirect-rule allowance on your plan.
- **HTTPS enforced.** Always Use HTTPS on, SSL/TLS mode Full (strict), Automatic HTTPS Rewrites on, minimum TLS 1.2, and HSTS with a long max-age. Add `includeSubDomains` and preload only after every subdomain, including the engine hostname, serves HTTPS correctly, because preload is hard to undo.
- **Cookies.** Session cookies are host-only on the www host with the `__Host-` prefix, `Secure` and `HttpOnly`.
- **DNS hygiene.** Enable DNSSEC and add CAA records. When email is added later, add SPF, DKIM and DMARC.
- **Zone.** Pages custom domains need the zone on Cloudflare DNS. Confirm you control the registrar account and can switch the nameservers.

## Confirmed product decisions (29 Nov 2026)

Four product decisions are now fixed, and each is specified in a section below. Registration at `/register` also changes my earlier authentication recommendation, so that change is called out here.

| Topic | Decision | Specified in |
| --- | --- | --- |
| Brand | Original premium identity: deep navy primary, refined blue and subtle cyan accents, light surfaces, Inter typography | Brand identity |
| Languages | English default and mandatory at launch. Polish first, then German, French, Spanish, Norwegian. i18next from day one. Notice content keeps its original language; translations are labelled | Internationalisation |
| Dark mode | Required at launch. Light is the default; users choose light, dark or system, and the choice persists | Design system and theming |
| Site structure | Marketing site and app in one Pages project, separated by route, sharing one design system | Site structure, routing and authentication |

**What changed in earlier sections**

- **Authentication.** Self-service `/login` and `/register` replace Cloudflare Access as the user sign-in. Access now only protects the Python engine's tunnel with a service token. Decision 4 in the table above is superseded by the proposal under Site structure, routing and authentication.
- **Test matrix.** Every responsive test also runs in light and dark themes.
- **Data model.** Adds `notice_texts` (original and translated notice text) and `user_preferences` (language and theme).
- **Diagram.** The system context diagram now shows the Cloudflare edge instead of Access in front of the app.

**Later brief revisions (same day).** The official palette replaces my first one, all logos are SVG and the raster image is retired from the site, the canonical domain is `https://www.bidradar-europe.com` with the apex redirecting to it over enforced HTTPS, and the Python engine is specified as deterministic with versioned rulesets. Each is reflected in the Official name, Brand identity and Python intelligence service sections.

**New decisions for you**

| # | Decision | Recommendation |
| --- | --- | --- |
| 6 | Sign-in method for launch | Google and Microsoft sign-in (OIDC), with passkeys and email-plus-password added later |
| 7 | Pricing and billing | Publish the pricing page with plan structure from you; leave checkout out of the MVP |
| 8 | Machine translation | Open-source models in the Python engine, cached per notice; no paid translation API |
| 9 | Trademark | Run a trademark and domain clearance for the name and logo before public launch |

## System context

&#91;embedded content: system context · request path, jobs and data stores\]

A request passes the Cloudflare edge, then the gateway Worker, which reads D1 and enqueues work. The jobs Worker consumes the queues, fetches TED, stores raw data in R2 and calls the Python engine through the Tunnel. The gateway calls the engine directly for interactive match and score requests.

## Cloudflare components

Seven Cloudflare products cover the platform; the limits below are the free-tier numbers the MVP is designed to fit, taken from Cloudflare's documentation (see Sources).

| Component | Role in BidRadar Europe | Design rule | Free-tier limit that shapes it |
| --- | --- | --- | --- |
| **Pages** | React + TypeScript SPA. Production branch plus one preview environment per pull request. | Build with Vite. The SPA talks only to the Workers API under the same domain (`/api/*`), so no CORS surface. | Preview URLs per branch; build minutes are limited, so keep CI builds lean. |
| **Workers** (API gateway) | Auth check, validation, routing, rate limiting, repository access, enqueueing, signed calls to Python. | One gateway Worker for HTTP, one consumer Worker for Queues, one scheduled Worker for Cron. They share the `core` package. | 100,000 requests/day, 10 ms CPU per request, 50 subrequests per request. |
| **D1** | Primary relational store: tenders, buyers, awards, organizations, users, alerts, match results. | Access only through repository interfaces; migrations in version control. | 500 MB per database, 5 GB per account, 10 databases, 50 queries per invocation, 100 bound parameters per query. |
| **R2** | Raw TED notices, exported PDFs, uploaded tender documents, nightly NDJSON snapshots for Python analytics. | Private buckets. Browser access only through short-lived signed URLs minted by a Worker. | 10 GB storage, 1M writes and 10M reads per month, no egress fees. |
| **Queues** | Ingestion pages, per-notice normalization batches, match runs, PDF exports. | One queue per job type, each with a dead-letter queue. Messages carry IDs, not payloads. | 10,000 operations/day and 24-hour retention, so batch work into few messages and retry fast. |
| **Cron Triggers** | TED imports, deadline monitoring, data refresh, snapshot export. | Cron only enqueues work; it never does the work itself. | 5 cron triggers per account and 10 ms CPU per run. |
| **Security** | Secrets, rate limiting, secure endpoints. | Secrets via Wrangler secrets; rate limiting by user and IP; service-to-service auth to Python (see Security). | Rate limiting availability varies by plan, so confirm it in the dashboard. |

**What the free limits force**

- The 10 ms CPU cap means a Worker cannot parse a large TED notice batch. Workers fetch and store raw payloads in R2, then hand parsing to Python or run it in a Queue consumer on Workers Paid.
- Queues bill per operation (write, read, delete). Send one message per page of notices, never one per notice, to stay far below 10,000 operations/day.
- Five cron triggers are enough if each one fans out: for example `sync-scheduler` (every 6 hours), `deadline-watch` (hourly), `snapshot-export` (nightly), `refresh-reference-data` (weekly), `housekeeping` (nightly).

## Python intelligence service

The FastAPI service is stateless, containerized and independent of Cloudflare's runtime. It owns every computation that is too heavy or too library-dependent for a 10 ms edge budget: matching, scoring, procurement analytics, historical analysis and competitor intelligence. I also recommend it owns TED notice parsing and normalization, because that is the largest CPU cost in ingestion.

**Contract (versioned, JSON over HTTPS)**

| Endpoint | Purpose | Called by |
| --- | --- | --- |
| `POST /v1/normalize` | Parse a batch of raw TED notices into the canonical schema | Queue consumer Worker |
| `POST /v1/match` | Rank tenders against an organization profile | API Worker, match queue |
| `POST /v1/score` | Score one tender-to-profile fit with explanations | API Worker |
| `POST /v1/analytics/buyer` | Buyer behavior and spend patterns | API Worker |
| `POST /v1/analytics/competitor` | Competitor win history and pricing signals | API Worker |
| `GET /healthz` | Liveness for monitoring and the Worker's circuit breaker | Cron, Worker |

The OpenAPI document that FastAPI generates is committed to the repo and used to generate the TypeScript client, so the Worker and the engine cannot drift apart silently.

**How Python gets data without touching D1**

1. Small inputs travel in the request body.
2. Bulk historical analysis reads nightly NDJSON snapshots from R2 through its S3-compatible API. Egress is free.
3. Anything else is a paged read from an internal Worker endpoint, authenticated like every other call.
4. Results return in the response or, for long jobs, through a callback to an internal Worker endpoint that writes via the repositories.

This keeps D1 credentials out of the Python host and keeps the repository layer the single place that knows the database.

**Securing the Worker-to-Python link**

- Python is reachable only through a Cloudflare Tunnel hostname protected by a Cloudflare Access service token. It exposes no public IP or open port.
- Each request is also signed with an HMAC over the body and a timestamp; FastAPI rejects stale or unsigned calls. Either layer alone would be enough to stop casual abuse; together they survive one misconfiguration.

**Hosting options**

| Option | Monthly cost | Trade-off |
| --- | --- | --- |
| A. Machine you already own, Cloudflare Tunnel | $0 | You operate uptime, updates and backups. Best for MVP. |
| B. Free-tier cloud VM, Cloudflare Tunnel | $0 if the provider's free tier still applies | Same operations burden; check the provider's current terms before relying on it. |
| C. Cloudflare Containers | Needs a paid Workers plan; confirm current pricing | Keeps everything on one platform and one deploy pipeline. Natural upgrade once there are paying users. |
| D. Another container host | Usually paid | Violates the no-paid-services rule unless a free tier suffices. |

**When Python is down.** Browsing, search, alerts and saved views keep working because they read D1 directly. Match and score results show their last-computed timestamp, queue consumers retry with backoff, and the Worker opens a circuit breaker after repeated health-check failures.

**Deterministic by design.** The engine is a deterministic rules-and-statistics engine: identical inputs and the same ruleset version always produce identical scores, rankings and explanations.

- **No randomness and no model inference at scoring time.** Matching and scoring use explicit, documented rules: CPV match tiers (exact code, same group, same division), region proximity, contract value band, deadline feasibility, buyer and sector history, and language-aware keyword lexicons. The weights live in a versioned ruleset file.
- **Fixed ordering.** Ties break by score, then publication date, then notice ID. Nothing depends on iteration order or the system clock; the evaluation date is an input.
- **Reproducible and explainable.** Each result stores `ruleset_version`, `engine_version` and a hash of its inputs, plus the contribution of every rule, so any score can be recomputed and shown to the user as "Why this score?".
- **Guarded by tests.** Dependencies are pinned from a lockfile. Golden-file tests run a fixed fixture set, and CI fails when output changes without a ruleset version bump.
- **Changes are versioned.** Altering a rule or weight publishes a new ruleset version. Existing results keep their old label until they are recomputed.
- **Isolated exceptions.** Machine translation uses statistical models, so it is separate from scoring: its output is cached, labelled and versioned, and it never feeds a score.

## European procurement data engine

The data engine is the most important component, so it gets its own architecture. Independent Python connectors fetch from every approved European source, archive each raw payload in R2, normalise it into one canonical model in a warehouse on the engine side, and push only the active and recent slice to D1 for the app. This replaces my earlier plan in which Workers fetched and parsed notices.

**Three storage tiers**

| Tier | Holds | Where | Size guard |
| --- | --- | --- | --- |
| Raw archive | Raw XML, JSON and CSV exactly as received, archived source records, permitted documents, generated reports | R2, compressed and immutable, referenced by key | R2's free allowance is 10 GB; a Europe-wide history will exceed it, so estimate before any backfill |
| Canonical warehouse | Every normalised notice, lot, award, link and derived value, with provenance | PostgreSQL on the engine host, accessed with SQLAlchemy (proposed; see decisions) | Disk on the engine host, backed up nightly to R2 |
| Application index | Users, company profiles, preferences, saved opportunities, watchlists, the source registry status, sync metadata, and an index of active and recent notices | D1 behind the repository interfaces | 500 MB per database on the free plan, so the index holds a rolling window, never full history |

Millions of historical records never enter D1. Historical intelligence such as buyer behavior and competitor history is computed in the warehouse and returned to the app through the engine's analytics endpoints, with results cached in D1.

**Who runs what.** The engine owns ingestion. One Cloudflare cron trigger starts sources that are due, a Worker calls the engine, and the engine does the fetching, parsing and storing. Workers never parse notices, which removes the 10 ms CPU problem from ingestion. The engine writes to R2 with a scoped access key and pushes index updates to D1 only through the gateway Worker, so it still holds no D1 credentials.

**Source registry**

The registry is expandable by design: adding a source means adding one definition file and one connector folder, with no change to the engine.

- **Static facts** live in versioned files in the repository, one per source, so every change is reviewed: country, source name, official URL, API endpoint, access method, data format, licensing, commercial-reuse permission with a link to the evidence, historical coverage and update frequency.
- **Runtime state** lives in D1 (`sources` and `sync_runs`): connector status, last successful synchronization, data-quality score and error history.

| Status | Meaning |
| --- | --- |
| Investigating | Access method and licence not yet established |
| Approved | Commercial reuse confirmed with evidence and a named reviewer |
| In development | Connector being built against recorded fixtures |
| Beta | Running but not shown to customers |
| Production | Live and monitored |
| Degraded | Failing health checks; other sources unaffected |
| Suspended | Stopped because the licence, terms or access changed |

**Licence gate.** No connector reaches Beta until its source is Approved. An unknown licence means the source is not ingested. The engine never bypasses authentication, CAPTCHA, access controls or technical restrictions, honours robots.txt and published terms, identifies itself with a descriptive user agent, and respects each source's rate limits.

**Initial inventory.** Every source below starts as Investigating, because I have not yet verified access or reuse terms for any of them except one fact about TED. The waves are my proposal for the order of work.

| Wave | Country or body | Sources named in the brief |
| --- | --- | --- |
| 0 | European Union | TED Search API (anonymous access confirmed), TED Open Data, TED SPARQL, TED XML downloads, Public Procurement Data Space |
| 1 | Norway | Doffin |
| 1 | United Kingdom | Find a Tender, Contracts Finder |
| 1 | Poland | e-Zamówienia |
| 2 | Germany, France, Netherlands, Spain | Öffentliche Vergabe, BOAMP, TenderNed, Plataforma de Contratación del Sector Público |
| 2 | Italy, Finland, Denmark, Sweden | ANAC, Hilma, Udbud.dk, official national sources |
| 3 | Portugal, Ireland, Romania, Czech Republic, Slovenia | Portal BASE, eTenders, SEAP/SICAP, Věstník veřejných zakázek, e-Naročanje |
| 4 | Every remaining EU member state, Iceland, Liechtenstein, Switzerland and other European markets | To be discovered |

TED mainly carries above-threshold notices, while national systems add below-threshold and local detail. I believe that is the case but it must be verified per source.

**Connector framework**

Every source gets an independent adapter behind one common interface.

| Part | Responsibility |
| --- | --- |
| Adapter (per source) | `discover()`, `fetch(cursor)`, `parse(raw)`, `normalize(record)` and `health()`, plus the source's mapping to the canonical model |
| Engine services (shared) | Pagination, cursor storage, incremental and historical modes, retry with exponential backoff and jitter, per-source rate limiting that honours `Retry-After`, structured error logging, synchronization history |

- **Isolation.** Each source runs as its own job with its own timeout and circuit breaker. A failing national source is marked Degraded and retried later; the rest of the European pipeline carries on.
- **Idempotency.** Records upsert by source ID, source record ID and content hash, so a re-run changes nothing.
- **Validation.** Records that fail the canonical schema go to a quarantine table with a pointer to their raw payload, never silently dropped and never repaired by guessing.
- **Tests.** Every connector ships recorded fixtures and passes one shared contract suite: pagination, cursor resume, parsing golden files, schema-valid output, rate-limit and error handling. CI makes no live network calls.
- **Repository layout.** `services/engine/connectors/<country>_<source>/`, `services/engine/registry/`, `services/engine/canonical/` and `services/engine/linking/`.

**Personal data.** Public notices can still contain named individuals. The canonical store keeps organizational contact points and drops names, emails and phone numbers of natural persons unless the source licence and the law clearly permit keeping them. This needs a legal review before the first production connector.

**Libraries and determinism.** The engine uses SQLAlchemy for warehouse access (PostgreSQL, with SQLite for tests), Pandas and NumPy for batch analytics, and scikit-learn only for deterministic work such as text-similarity vectors. Any statistical component uses fixed seeds and a fixed vocabulary, is fitted offline and versioned, never trains at request time, and is covered by golden tests, so the engine stays deterministic.

**Cost reality.** Full European coverage with history will not fit the free tiers: raw data will pass R2's 10 GB allowance, and ingesting dozens of sources needs a reliable always-on engine host. The plan keeps cost low by compressing raw payloads, keeping the warehouse on the engine host, and adding sources in waves. Each wave should include a storage and compute estimate before its backfill starts.

**Development environment.** Work happens in Google Antigravity against the GitHub repository. This document is the shared contract; an `AGENTS.md` with build, test and style rules is created in Phase 1.

**Decisions needed**

| # | Decision | Recommendation |
| --- | --- | --- |
| 10 | Where the canonical warehouse lives | PostgreSQL on the engine host with nightly backups to R2. The alternative is DuckDB over Parquet files in R2, which needs no database server but is weaker for cross-source linking |
| 11 | Order of source waves | Approve or change the proposal above |
| 12 | Raw archive policy | Keep all raw payloads compressed in R2 and revisit when storage approaches 10 GB |

## Canonical model, deduplication and historical linking

Every source is normalised into one European model, and related notices are linked into a single procurement history, so the same opportunity is never counted twice and its full story is visible.

**Standards.** Source mappings target eForms business terms. The eProcurement Ontology aligns vocabulary and exports. Classification uses CPV for subject and NUTS for region, with ISO 3166 country codes and ISO 4217 currency codes.

**Canonical fields**

| Group | Fields |
| --- | --- |
| Identity | Tender ID (internal), source ID, original source identifier, procedure identifier, lot identifier |
| Buyer and place | Country, region, contracting authority, buyer identifier |
| Content | Title, description, original language, CPV codes, NUTS codes |
| Procedure | Contract type, procedure type |
| Money | Estimated value, currency, awarded supplier, awarded value |
| Dates and status | Publication date, submission deadline, award date, contract status |
| Provenance | Original source URL, source licence, import timestamp, last modification timestamp, raw archive key, content hash |

**Source values versus calculated values**

- Every field can be empty. A missing value stays missing; the engine never invents one.
- Source values are stored exactly as published, with their original language, currency and units.
- Calculated values, such as a value converted to euros (with the rate and date used), a deadline in UTC, a status class, a cluster ID or a data-quality score, are stored separately and each carries the ruleset version that produced it. The interface marks them as calculated.
- Original text is kept per language in `notice_texts`, as described under Internationalisation, and translations never replace it.
- In D1, the `notices` table becomes the application index: a subset of these fields plus the cluster ID.

**Deduplication and linking**

1. **Same record.** The same source and source record ID updates the existing record.
2. **Official identifiers.** A shared notice, procedure or lot identifier links records decisively, including across sources.
3. **Candidate generation.** Records are compared only within blocks: same country, same buyer (by identifier or normalised name), same CPV division and a publication-date window. This keeps comparison fast at millions of records.
4. **Deterministic scoring.** Weighted rules over buyer match, reference number equality after normalisation, CPV overlap, date proximity, value closeness and title similarity. Title similarity is controlled text similarity: fixed-vocabulary character n-gram or TF-IDF cosine on language-normalised text.
5. **Decision bands.** Above the upper threshold records link automatically, between the thresholds they go to a review queue, and below the lower threshold they stay separate. Each decision stores its evidence and ruleset version and can be reversed.
6. **Clusters.** Linked records form one procurement with a stable ID derived from its earliest official identifier. Merges and splits are logged.

**Relations between notices**

| Relation | Effect |
| --- | --- |
| Prior information | Earlier signal of a procurement; becomes part of its history |
| Contract notice | The opportunity itself |
| Correction, change | Updates the existing opportunity |
| Contract award | End state of the same procurement; records supplier and awarded value |
| Contract modification | Updates the awarded contract |

Each relation records which notice came first and which supersedes which. All original source references stay on the cluster, and the app shows every source that published it.

**Counting rule.** Your brief stops at "Do not count corrections". I applied the likely meaning: corrections, changes and modifications update the existing opportunity and are never counted as new opportunities in counts, alerts or analytics. Please confirm or send the rest of that section.

**Data quality.** A deterministic score per record (completeness of required fields, validation outcome, freshness) rolls up to a score per source, shown in the source registry and flagged when it falls. A percentage shown to users, such as "94% match", is the deterministic fit score on a scale of 0 to 100, always paired with the reasons behind it and never presented as a probability.

**Master build prompt: how it landed here.** The data engine, source registry, connector framework, canonical model and linking are specified in the two sections above and in the phase plan (Phase 0 and Phases 2 to 4). D1 holds only the application index, not the full archive. `POST /v1/normalize` is superseded by `POST /v1/sync/{source_id}`. Tailwind CSS is configured from the design tokens rather than defining its own palette. Personalised interface copy is written with the product voice rules and uses the deterministic score with its reasons. The last section of the prompt was cut off at "Do not count corrections"; the counting rule above is my reading until the rest is supplied.

## Data architecture

D1 is the MVP database, accessed only through repository interfaces defined in a shared `core` package. Business logic imports interfaces; only the `adapters/d1` package imports `D1Database`. Moving to PostgreSQL means writing `adapters/postgres` and running the same contract tests against it.

**Schema domains**

| Domain | Main tables | Notes |
| --- | --- | --- |
| Identity and tenancy | `organizations`, `users`, `memberships` | Every tenant-owned row carries `organization_id`. |
| Reference data | `cpv_codes`, `nuts_regions`, `countries`, `procedure_types` | Loaded from official code lists by the weekly refresh job. |
| Procurement | `notices`, `notice_cpv`, `lots`, `buyers`, `awards`, `suppliers`, `notice_texts` | `notices.ted_publication_number` is unique; `content_hash` detects changed re-publications; `raw_r2_key` points to the source document. |
| Intelligence output | `org_profiles`, `match_results`, `buyer_stats`, `competitor_stats` | Each row stores `ruleset_version` and `computed_at` so stale results are visible. |
| Workflow | `saved_searches`, `alerts`, `watchlist`, `documents`, `export_jobs`, `ingestion_runs`, `user_preferences`, `sessions` | `ingestion_runs` records cursor, counts and errors for each import. |

**Portability rules (enforced in code review and a CI lint)**

| Concern | Rule | Reason |
| --- | --- | --- |
| Keys | ULID or UUID stored as TEXT; no reliance on `rowid` or autoincrement | Maps to `uuid` in PostgreSQL |
| Timestamps | ISO-8601 UTC strings | Maps to `timestamptz` |
| Money | Integer minor units plus an ISO currency code, never floats | Exact in both engines |
| Booleans | 0/1 integers, converted in the adapter | PostgreSQL has a real boolean |
| JSON | Stored as TEXT, parsed in the app; no `json_extract` in business queries | Becomes `jsonb` later without query rewrites |
| Upserts | `INSERT ... ON CONFLICT DO UPDATE`, never `INSERT OR REPLACE` | The first form works in both |
| Search | Behind a `SearchRepository`; FTS5 now, `tsvector` later | Full-text syntax differs between engines |
| Pagination | Keyset (`WHERE (date, id) < (?, ?)`), never large `OFFSET` | Cheaper rows-read on D1 and faster on PostgreSQL |
| Transactions | Behind a `UnitOfWork` built on `db.batch()` | D1 has no interactive transactions |
| Parameter limit | Repositories chunk bulk inserts and `IN` lists to stay under 100 bound parameters | D1 limit |

Repository interface shape:

```ts
export interface NoticeRepository {
  getById(id: string): Promise<Notice | null>;
  getByTedNumber(n: string): Promise<Notice | null>;
  upsertMany(notices: Notice[]): Promise<UpsertResult>;
  search(q: NoticeQuery, page: KeysetPage): Promise<Page<Notice>>;
  listClosingBefore(date: string, limit: number): Promise<Notice[]>;
}
```

**Migrations.** Numbered forward-only SQL files in `db/migrations/` (`0001_init.sql`), applied with `wrangler d1 migrations apply` to separate dev, preview and production databases. A CI script rejects SQLite-only constructs in the portable subset. Each release exports a snapshot to R2 before migrating production.

**Indexes.** Design from the query list, then confirm each with `EXPLAIN QUERY PLAN`. D1 meters rows read, so a good index is also a cost control.

- `notices(ted_publication_number)` unique
- `notices(publication_date DESC, id)` for the default feed
- `notices(cpv_main, publication_date DESC)` and `notices(buyer_id, publication_date DESC)`
- `notices(deadline)` for deadline monitoring
- `notice_cpv(cpv_code, notice_id)`
- `match_results(organization_id, score DESC, notice_id)`

**Path to PostgreSQL**

1. Write the contract test suite against the repository interfaces; it runs on D1 today.
2. Add `adapters/postgres` and make the same suite pass on PostgreSQL.
3. Copy data through the nightly NDJSON snapshots in R2 using PostgreSQL `COPY`.
4. Connect Workers through Cloudflare Hyperdrive, or move the data-access endpoints next to Python.
5. Cut over per environment: preview first, then production after a dual-read comparison.

## Key data flows

Every flow follows one pattern: Cron or an API call enqueues a small message, a consumer does one step, and the next step is enqueued. Every step is idempotent so a retry never duplicates data.

**1. TED ingestion**

1. The cron `sync-scheduler` finds sources in the registry that are due and sends each one a `POST /v1/sync/{source_id}` request to the Python engine, signed and sent through the tunnel.
2. The engine runs that source's connector with its stored cursor, rate limit and circuit breaker, and saves each raw payload to the R2 archive under `raw/<source_id>/<date>/`.
3. It parses and normalises records into the canonical model, validates them, and sends invalid records to quarantine with the reason.
4. It writes canonical records to the warehouse idempotently, then runs deduplication and linking, so corrections and changes update the existing opportunity.
5. It returns the changed index rows to the Worker (the engine never holds D1 credentials), and the Worker upserts them into D1 through `NoticeRepository` (unique source ID plus `content_hash`).
6. The Worker records the run in `sync_runs`, advances the cursor, and enqueues `match` messages for changed opportunities. Failures stay isolated to that source and keep the R2 key for replay.

**2. Matching and scoring**

1. A new-notice batch or an edited organization profile enqueues a `match` message.
2. The Worker narrows candidates in D1 by CPV code, NUTS region and open deadline, so Python ranks hundreds of notices, not the whole table.
3. Python returns scores with explanations; the Worker upserts `match_results` with `ruleset_version` and `computed_at`, then evaluates alert rules.

**3. Deadline monitoring**

1. Cron `deadline-watch` runs hourly and calls `listClosingBefore` for watchlisted and saved-search notices.
2. It enqueues one notification job per organization, creating in-app alerts in D1 and refreshing an ICS calendar feed.
3. Outbound email is out of the MVP because it needs a sending service; add it behind a `Notifier` interface later.

**4. PDF export**

1. The API Worker inserts an `export_jobs` row and enqueues it.
2. The consumer gathers the data and calls Python, which renders the PDF; Workers cannot spend that CPU.
3. The Worker writes the PDF to R2, marks the job done, and the UI downloads it through a short-lived signed URL.

**5. Nightly snapshot**

Cron `snapshot-export` pages each table into NDJSON files in R2. They serve as Python's bulk-analytics input, a backup, and the data source for a future PostgreSQL copy.

TED's page does not state rate limits or bulk-download options in what I could read, so the fetch size and pacing are an open item for the first implementation phase (see Risks).

## Security model

Security is layered so that one misconfiguration does not expose tenant data. The decisive rule is that tenant isolation lives in the repository layer, not in individual route handlers.

| Layer | Control |
| --- | --- |
| Edge | TLS in Full (strict) mode, HSTS, Cloudflare's managed WAF rules, and a Content-Security-Policy plus other headers set in the Pages `_headers` file. |
| Authentication | In-app sign-in with Google and Microsoft (OIDC) and server-side sessions in secure cookies. The gateway Worker checks the session on every request. No passwords are stored at launch. |
| Authorization | Every repository method takes a `TenantContext` and adds `organization_id` to the query. A handler cannot forget it. Roles (owner, member, viewer) are checked in one `authorize()` function. |
| Rate limiting | The Workers rate-limiting binding keyed by user for the API, stricter per-IP limits on unauthenticated routes, and per-organization daily quotas in D1 for expensive endpoints (match, export). |
| Input handling | Schema validation (Zod) at the Worker boundary; D1 access only through prepared statements with `.bind()`; no string-built SQL. |
| Secrets | Set with `wrangler secret put`, one set per environment, never in `wrangler.toml` or the repo. The Python host reads its secrets from environment variables or a local secret store. Rotation steps are listed in the runbook. |
| Worker to Python | Tunnel plus Access service token plus HMAC-signed bodies with timestamps, as described in the Python section. |
| Storage | R2 buckets stay private. Downloads go through a Worker that checks authorization and streams the object, or through short-lived presigned URLs. |
| Audit | An `audit_log` table records exports, profile edits, membership changes and admin actions, with actor, organization and timestamp. |

**Data location.** Because this is a European product, create the D1 database with an EU location hint and the R2 buckets with the EU jurisdiction. Both are chosen at creation time, so confirm the exact options in Cloudflare's documentation before the first `d1 create` and `r2 bucket create`.

**What is not sensitive.** TED notices are public data. The sensitive assets are organization profiles, watchlists, uploaded tender documents and match results, which is why the tenant and audit controls above focus on them.

## Repository, environments and deployment requirements

The code lives in one monorepo so the Worker, the web app and the Python contract version together.

```text
bidradar-europe/
  apps/web/            React + TypeScript + Vite  -> Cloudflare Pages
  apps/api/            gateway Worker (HTTP)
  apps/jobs/           Queue consumers + scheduled handlers (Worker)
  packages/core/       domain types, services, repository interfaces
  packages/adapters-d1/  D1 implementations (postgres adapter added later)
  packages/engine-client/  TypeScript client generated from the OpenAPI file
  services/engine/     FastAPI app, Dockerfile, pytest
  db/migrations/       numbered SQL files
  infra/               wrangler configs, tunnel config, runbook
```

**Environments**

|  | Local | Preview (per pull request) | Production |
| --- | --- | --- | --- |
| Web | `vite dev` | Pages preview deployment | Pages production branch |
| Workers | `wrangler dev` with local D1, R2 and Queues | Worker environment `preview` | Worker environment `production` |
| D1 | Local SQLite file | One shared `bidradar-europe-preview` database | `bidradar-europe-prod` database (EU) |
| R2 | Local simulation | `bidradar-europe-preview` bucket | `bidradar-europe-prod` bucket (EU) |
| Queues | Local simulation | Queues with a `-preview` suffix | Queues plus dead-letter queues |
| Python engine | `uvicorn` on localhost | Staging engine behind its own tunnel hostname, or a mock | Production engine behind the production tunnel hostname |
| Cron | Triggered manually | Disabled | Enabled |

**What you need before deployment**

| Requirement | Detail |
| --- | --- |
| Cloudflare account | With a payment method on file. Stays at $0 within free allowances. |
| The domain bidradar-europe.com on Cloudflare DNS | Needed for the Tunnel hostname, Access service tokens, OIDC redirect URLs and the production URL. You supply it: confirm registrar access and that the nameservers can move to Cloudflare. |
| Python host | A machine or VM that can run Docker and `cloudflared`, with outbound internet only. No inbound ports. |
| Developer tools | Node 22, pnpm, Wrangler 4, Python 3.12, Docker, `cloudflared`. |
| Source control and CI | A Git host with CI (GitHub Actions assumed). |
| CI credentials | A Cloudflare API token limited to Workers, Pages, D1, R2 and Queues edit rights for this account, plus the account ID, stored as CI secrets. |
| Application secrets | `ENGINE_HMAC_SECRET`, `SESSION_PEPPER`, the Google and Microsoft OIDC client IDs and secrets, `TURNSTILE_SECRET`, the Access service token ID and secret for the engine, and on the Python host the R2 S3 access keys. |

**First-time bootstrap, in order**

1. Add bidradar-europe.com to Cloudflare and confirm DNS is active.
2. Create the D1 databases with an EU location hint and the R2 buckets with the EU jurisdiction.
3. Create the Queues and their dead-letter queues.
4. Create the Access service token for the engine, the Google and Microsoft OIDC clients, and the Turnstile widget for registration.
5. Create the Tunnel, install `cloudflared` on the Python host and start the engine container.
6. Put the generated IDs into the Wrangler configs; set secrets with `wrangler secret put` for each environment.
7. Apply migrations to each D1 database.
8. Deploy the gateway and jobs Workers; enable cron only in production.
9. Create the Pages project from the repo with the Vite build command and output directory.
10. Run the smoke test: log in, search notices, trigger a manual import, run a match, export a PDF, confirm the deadline job runs.

**CI/CD**

- On every pull request: type-check, lint, unit tests, repository contract tests, the SQL dialect lint, Python tests, and the OpenAPI drift check. Then deploy the preview web and Worker and apply migrations to the preview database.
- On merge to `main`: export a D1 snapshot to R2, apply migrations to production, deploy the Workers and the Pages production build, and publish the engine image with a version tag. The Python host pulls the new tag.
- Rollback: `wrangler rollback` for Workers, promote the previous Pages deployment, redeploy the previous engine tag. Migrations are forward-only and written as expand-then-contract steps; data is recovered from the pre-migration snapshot or D1 point-in-time restore.

**Monitoring.** Workers logs for the gateway and jobs, `/healthz` on the engine polled by a cron job, and an `ingestion_runs` view in the admin UI showing the last success, counts and errors. A failed import or a full dead-letter queue raises an in-app alert.

## Cost model and upgrade triggers

The MVP can run at $0 per month plus the renewal of bidradar-europe.com, as long as the Python engine runs on hardware you already have. Each line below says what pushes it onto a paid plan.

| Item | MVP cost | What triggers payment |
| --- | --- | --- |
| Pages, Workers | $0 | More than 100,000 requests/day, or work that needs more than 10 ms CPU. Workers Paid (about $5/month; confirm current price) lifts both. |
| D1 | $0 | A database over 500 MB, or an account over 5 GB. Paid raises the per-database cap to 10 GB. |
| R2 | $0 | Over 10 GB stored or the monthly operation allowances. Egress is free either way. |
| Queues | $0 | More than 10,000 operations/day on Free. Paid allows 1M operations/month included, then $0.40 per million. |
| Cron Triggers | $0 | More than 5 triggers on Free. |
| Access, Tunnel | $0 | Access now covers only the engine service token and optional admin tools; confirm its limits. Turnstile and Tunnel are free. |
| TED Search API | $0 | None; it needs no API key. |
| Python host | $0 on an existing machine | Moving to Cloudflare Containers or another host. |
| Domain | Annual renewal of bidradar-europe.com | An existing cost, not new infrastructure. |

**Graceful degradation.** The gateway returns a clear 503 with a retry hint when a free daily limit is reached, the UI shows the last-computed data, and a daily usage check in the admin view warns before limits are hit. The most likely first upgrade is Workers Paid at $5/month, triggered by ingestion CPU rather than traffic.

## Risks, open questions and implementation phases

**Risks**

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Self-hosted Python engine goes offline | Matching, scoring and exports stall | Circuit breaker, stale-result labels, queue retries; upgrade path to Cloudflare Containers |
| 10 ms CPU cap on Workers Free | Parsing or hashing fails mid-request | Keep Workers thin, parse in Python, budget Workers Paid if needed |
| D1 size cap (500 MB per database free) | Import stops when full | 24-month window, raw data in R2, yearly databases, size alert at 70% |
| Queue messages expire after 24 hours on Free | A long outage loses queued work | `ingestion_runs` cursor is the source of truth; cron re-enqueues any gap |
| Unknown TED rate limits and bulk options | Imports throttled or blocked | Read the Swagger spec first; paced fetching with backoff and a cached cursor |
| Free-tier terms change | Surprise limits or cost | Abstractions around every Cloudflare binding; quarterly limits review |
| Self-built authentication carries security risk | Account takeover or abuse | Hide it behind an `AuthProvider` interface; use OIDC and audited libraries, rate-limit auth routes, add Turnstile on registration |

**Open questions**

- Which machine will host the Python engine for the MVP, and is a Cloudflare-hosted option acceptable later?
- How many TED months or years must be searchable on day one?
- How many users does the pilot have? This sets the request budget.
- Are email alerts required in the MVP, or are in-app alerts and a calendar feed enough?
- Which TED notice types are in scope: contract notices only, or also prior information and award notices?
- Which source documents may be copied into R2, and under what licence?

**Implementation phases**

0. **Source investigation.** For each wave 0 and wave 1 source: licence, access method, rate limits, formats, sample data and robots.txt review, recorded in the registry. Gate: each source has a documented status and a go or no-go decision. No code is written for a source before this.
1. **Foundation.** Monorepo, `AGENTS.md`, CI, D1 schema and migrations, repository interfaces with contract tests, OIDC sign-in and sessions, design tokens (Tailwind configured from them) and the shared UI package, i18n scaffolding (English at launch), light, dark and system themes, the app shell, health endpoints. Gate: a pull request deploys a working preview.
2. **Ingestion core.** Source registry, connector framework with shared contract tests, R2 raw archive, warehouse, canonical model, quarantine, `sync-scheduler`, and the TED connector as the first source. Gate: seven days of TED notices imported, and a re-run changes nothing.
3. **National connectors.** Waves 1 to 4 in order, one source at a time, each passing the contract tests and the licence gate before it reaches Beta. Gate per source: a documented import with a data-quality score.
4. **Linking and search.** Deduplication, historical linking and notice relations, notice browse and search over the D1 index. Gate: linking is deterministic, reversible and covered by golden tests.
5. **Intelligence.** Organization profiles, matching and scoring, alerts, deadline monitoring. Gate: results are reproducible and carry `ruleset_version`.
6. **Analytics and exports.** Buyer and competitor analytics, PDF export, nightly snapshots. Gate: an analyst can export a bid brief end to end.
7. **Hardening.** Rate limits, audit log, load check against free limits, runbook, a PostgreSQL adapter spike, and the Polish translation review and release. Gate: contract tests pass on both D1 and PostgreSQL.

**Implementation status (Nov 29, 2026).** The repository now holds a first working skeleton, verified by builds, typechecks and 14 engine tests, but not deployed and not run against live data.

| Area | Built | Not built or unverified |
| --- | --- | --- |
| Web app | Routes, light, dark and system themes, English i18n, Tailwind from tokens, session-guarded `/app`, opportunities, matches, alerts, analytics, competitors, settings and profile | Prerendering for SEO, separate bundles, languages other than English, charts, PDF export |
| Worker | Gateway, Google and Microsoft OIDC with PKCE, hashed sessions, Turnstile on registration, notices, profile, matches, alerts and analytics APIs, `sync-scheduler` and `deadline-watch` crons, linking after sync | Rate limiting, audit log, queues, R2 raw archive writes, review UI for uncertain links, email alerts |
| Engine | Canonical model, connector contract, TED connector, source registry with licence gate, deterministic linking and clustering (`link-2026.2`), deterministic scoring (`score-2026.1`), signed `/v1/sync`, `/v1/score`, `/v1/link` | Warehouse and raw archive, connectors for waves 1 to 4, live verification of TED field names and rate limits |
| Database | D1 migrations 0001 to 0005 (index, profiles, alerts, awards, links) | Not applied to a real D1 database |

**Deviations from the design above.** The Worker pulls results from the engine and writes to D1, instead of the engine pushing to an internal Worker endpoint. Scoring weights and the alert threshold are first proposals. Profiles belong to users, not organizations. Linking gained an exact-title bonus within 90 days because notices without a shared identifier could never reach the automatic threshold.

**What only you can do next.** Create the Pages project, D1 database, R2 bucket and OAuth clients, set the secrets listed in `wrangler.toml`, review the TED licence and set `licence_reviewed`, and run one live TED request to record a real fixture.

No implementation starts until the five decisions in the summary are confirmed.

## Site structure, routing and authentication

One Pages project serves two logically separate products: a public marketing site that is prerendered for speed and search, and a signed-in application that is a code-split single-page app. They share the design system, the i18n package and the brand, and nothing else.

| Route | Purpose | Rendering | Search indexing |
| --- | --- | --- | --- |
| `/` | Landing page | Prerendered static HTML | Indexed |
| `/features` | Product features | Prerendered | Indexed |
| `/pricing` | Subscription plans | Prerendered from a typed plans file | Indexed |
| `/about` | About BidRadar Europe | Prerendered | Indexed |
| `/login`, `/register` | Authentication | Small auth entry, minimal JavaScript | Not indexed |
| `/app` | Dashboard | Client-rendered SPA behind a session check | Not indexed, blocked in robots.txt |
| `/app/opportunities` | Procurement search | SPA, lazy route chunk | Not indexed |
| `/app/analytics` | Intelligence and analytics | SPA, lazy chunk with charts and map | Not indexed |
| `/app/competitors` | Competitor intelligence | SPA, lazy chunk | Not indexed |
| `/app/settings` | User and company settings, language, theme | SPA, lazy chunk | Not indexed |
| `/pl/...`, `/de/...` and so on | Translated marketing pages | Prerendered per language | Indexed, linked with hreflang |

**Pages configuration**

- One Vite multi-entry build produces three bundles: `marketing`, `auth` and `app`. The marketing bundle never loads application code, which keeps the landing page within its 100 KB budget.
- `_redirects` sends `/app/*` to the app shell so deep links and refreshes work.
- `_headers` sets `noindex` and `no-store` on app HTML, immutable caching on hashed assets, and the Content-Security-Policy.
- `robots.txt` and `sitemap.xml` are generated at build time, with per-language alternates in the sitemap.
- Each marketing page carries a canonical URL, `hreflang` links, Open Graph and Twitter metadata, and structured data for the organization and the software product.
- `/api/*` reaches the gateway Worker on the same hostname, so session cookies are same-origin and there is no CORS surface. Preferred: a Worker route on `/api/*`. Fallback: a Pages Function that forwards to the Worker through a service binding. Confirm which one works with the Pages custom domain in Phase 1.
- The monorepo gains two shared packages, `packages/ui` (design system and components) and `packages/i18n` (locale files and configuration).

**Authentication and registration (replaces the Access plan)**

Self-service registration needs real user accounts, and the free Workers plan's 10 ms CPU budget makes password hashing a poor fit. My proposal for launch:

1. **Sign-in.** Google and Microsoft sign-in through OpenID Connect. It covers most business users, stores no passwords and needs no outbound email.
2. **Sessions.** A random 256-bit token in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie. Only its SHA-256 hash is stored in D1, with sliding expiry. Mutating requests also check the `Origin` header.
3. **Registration.** The first sign-in creates the user. A short onboarding flow then creates the organization and its profile (sectors and CPV codes, regions, company size, language), which feeds matching from the first visit. Acceptance of the terms and privacy notice is stored with its version and timestamp.
4. **Abuse protection.** Cloudflare Turnstile (free) on `/register`, and strict rate limits on `/api/auth/*`.
5. **Later.** Passkeys and email-plus-password, with password hashing on Workers Paid. Email verification and magic links need an outbound email service, which is a separate decision.
6. **Boundaries.** Everything sits behind an `AuthProvider` interface. SPA route guards only improve the user experience; the gateway Worker enforces every permission.

Cloudflare Access is still used, but only to protect the engine tunnel with a service token and, if wanted, internal admin tools.

**Pricing page.** It reads plan names, features and prices from one typed file, so marketing can change it without touching the app. Checkout and billing are out of the MVP. A payment provider, if added later, charges per transaction rather than a monthly fee, which keeps fixed infrastructure cost at zero.

## Brand identity

BidRadar Europe's identity is a radar scanning beneath a restrained arc of gold stars: concentric rings and a cyan sweep that find opportunities. The tagline is "Discover opportunities. Win contracts." The mark follows the concept you supplied, redrawn as clean geometric vector artwork in the official palette. Every logo is an SVG, and no raster image is used as the website logo. See the legal note under Logo system.

![BidRadar Europe primary horizontal logo](../brand/bidradar-europe-logo-horizontal-light.svg)

**Logo system**

| Asset | File | Use |
| --- | --- | --- |
| Primary horizontal logo, dark background | `bidradar-europe-logo-horizontal-dark.svg` | Marketing hero, dark sections, presentations, header in dark mode |
| Primary horizontal logo, light background | `bidradar-europe-logo-horizontal-light.svg` | Header in light mode, documents, emails |
| Compact logo, dark and light | `bidradar-europe-logo-compact-dark.svg`, `bidradar-europe-logo-compact-light.svg` | App header and narrow spaces, one line without the tagline |
| Standalone icon | `bidradar-europe-icon.svg` | Transparent mark with the star arc; collapsed sidebar, loaders, social avatars |
| App icon | `bidradar-europe-app-icon.svg`, plus PNG exports `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon-180.png` | Full-bleed Deep Navy square with the mark inside the maskable safe zone; the platform applies its own rounding |
| Favicon | `bidradar-europe-favicon.svg`, plus `favicon-32.png` | Simplified radar without stars and with heavier rings so it reads at 16 px; SVG for modern browsers, PNG as fallback |

- The website serves SVG logos only. The raster image you supplied earlier is kept as a design reference and is not used on the site, because a textured raster with its own background cannot serve the header in both themes, small sizes or high-density screens.
- The wordmark and tagline are Inter converted to outlines, so they render identically everywhere without the font installed.
- Clear space on every side is half the height of the capital B in the wordmark. Minimum width is 160 px for the primary logo, 110 px for the compact logo and 24 px for the icon; below 32 px use the simplified favicon-style mark.
- Gold is a restrained accent: the star arc and small premium highlights such as a top-match badge. It is never used for body text, because gold on white measures only 1.85:1.
- All earlier drafts, including the B-and-ping mark and the first star-arc versions, are retired and superseded by this set.
- **Legal note on the stars.** A ring of gold stars on blue resembles the emblem of the European Union, whose use is regulated and which can suggest an official EU connection. That can complicate trademark registration and may mislead public buyers about who operates the service. A trademark lawyer should review the mark before launch. A version without the stars is easy to produce if needed.

**Colour.** The seven brand colours below are fixed. The semantic roles beneath them are what the interface uses; values marked "derived" are tints and shades I computed because the brand colours alone do not meet contrast needs. Every text pair passes WCAG AA (4.5:1) and every control boundary passes 3:1.

| Brand colour | Hex | Role |
| --- | --- | --- |
| Deep Navy | `#071A33` | Brand primary, dark-mode background, logo tile, primary text on light |
| Navy Blue | `#102B4C` | Dark-mode surfaces, dark sections and headers |
| Electric Blue | `#1685E8` | Primary actions, chart series, the logo rings |
| Cyan | `#20C5E8` | Signals, highlights, dark-mode links, the radar sweep |
| White | `#FFFFFF` | Light-mode surfaces and text on dark |
| Light Background | `#F5F8FC` | Light-mode page background |
| Gold Accent | `#E5B94C` | Restrained premium accent: stars, top-match highlights |

| Interface role | Light | Dark | Contrast (light / dark) |
| --- | --- | --- | --- |
| Background | `#F5F8FC` | `#071A33` | not applicable |
| Surface | `#FFFFFF` | `#102B4C` | not applicable |
| Raised surface | `#FFFFFF` plus shadow | `#163860` (derived) | not applicable |
| Decorative border | `#E3E8F2` (derived) | `#25456F` (derived) | not applicable |
| Control border | `#7F93B5` (derived) | `#5B7BA8` (derived) | 3.11 / 3.29 |
| Text | `#071A33` | `#F5F8FC` | 17.43 / 13.39 |
| Secondary text | `#4A5878` (derived) | `#A9B8D8` (derived) | 7.10 / 7.16 |
| Primary button | `#1685E8` fill with `#071A33` label | same | 4.61 |
| Link and focus ring | `#0E66BA` (derived) | `#20C5E8` | 5.79 / 6.94 |
| Cyan text | `#0B7A91` (derived) | `#20C5E8` | 4.99 / 6.94 |
| Gold | `#E5B94C` for fills; `#8A6410` (derived) for text | `#E5B94C` | 5.37 / 9.44 |
| Success | `#0F7B45` (derived) | `#4CD08B` (derived) | 5.33 / 7.27 |
| Warning | `#8A5A00` (derived) | `#F2B84B` (derived) | 5.93 / 7.97 |
| Danger | `#C0283A` (derived) | `#FF7A86` (derived) | 5.82 / 5.69 |

White on Electric Blue measures only 3.78:1, so primary buttons carry a Deep Navy label instead of a white one.

**Typography.** Inter Variable, licensed under the SIL Open Font License and self-hosted, subset to Latin and Latin Extended so Polish, Norwegian, German, French and Spanish characters all render. Figures use tabular numerals in tables and charts.

| Style | Size / line height | Weight | Notes |
| --- | --- | --- | --- |
| Display | 48 / 56 px, 36 / 44 on phones | 700 | Tracking -0.02 em, marketing only |
| Heading 1 | 36 / 44 px, 28 / 36 on phones | 700 |  |
| Heading 2 | 28 / 36 px, 22 / 30 on phones | 600 |  |
| Heading 3 | 20 / 28 px | 600 |  |
| Body | 16 / 24 px | 400 | Never smaller on phones |
| Small | 14 / 20 px | 400 or 500 | Table cells, helper text |
| Caption | 12 / 16 px | 500 | The minimum size anywhere |

**Personality and voice.** Friendly, intelligent, professional.

| Trait | Sounds like | Avoid |
| --- | --- | --- |
| Friendly | "No matching tenders yet. Widen your regions or add a CPV code." | Jokes, exclamation marks, mascots |
| Intelligent | "Matched on CPV 72000000 and region PL92. Why this score?" | AI buzzwords, sparkle icons, "magic" |
| Professional | "We couldn't reach the matching engine. Showing results from 09:40." | Jargon, blame, vague errors |

The product shows its intelligence through transparent scores and explanations, not through AI branding. That is also what keeps it from looking like a generic AI-generated site.

**Signature motif and what we avoid.** The radar, concentric rings with a sweep, is the single recurring graphic device. It appears in the hero, empty states and the loading indicator, always sparingly. We avoid purple gradients, glassmorphism, abstract blobs, robot imagery and stock photography.

**Not yet done.** A trademark and domain clearance that covers the name, the logo and the star arc, the social-image set, and a formal brand guidelines document. The design system artifact and the real components come in Phase 1.

## Design system and theming

The design system lives in `packages/ui` and is the only source of visual decisions for both the marketing site and the app. It is built from tokens, accessible primitives and a small set of composed components.

**Tokens.** Three layers, all CSS custom properties, so a theme change costs nothing at runtime and there is no CSS-in-JS in the bundle.

| Layer | Examples | Rule |
| --- | --- | --- |
| Primitive | The palette steps, the type scale, a 4 px spacing scale | Never used directly in components |
| Semantic | `--bg`, `--surface`, `--text`, `--border`, `--action`, `--signal`, `--success`, `--warning`, `--danger` | What components use; each has a light and a dark value |
| Component | `--button-bg`, `--table-row-hover` | Only where a component needs an exception |

Other token groups: radius (6, 10 and 16 px), elevation, motion (120 and 200 ms with one easing curve), and breakpoints at 768, 1024, 1280 and 1440 px with phones as the base. In dark mode, elevation comes from lighter surfaces and borders rather than shadows.

**Components.** Accessible behavior comes from Radix UI primitives (MIT licence), styled with the tokens.

| Group | Components |
| --- | --- |
| Foundations | Button, icon button, input, select, checkbox, radio, switch, tabs, tooltip, popover, toast |
| Procurement | Combobox for CPV codes and regions, deadline pill, match-score badge, notice card, original-versus-translation label |
| Data | Responsive data table that becomes cards on phones, chart wrappers, Europe map, skeleton loaders |
| Layout | App shell with bottom tab bar, collapsible rail and full sidebar; bottom sheets on phones and dialogs elsewhere |
| States | Empty-state illustrations, error panels, the radar-ping loading indicator |
| Settings | Language switcher, theme switcher |

**Theme behavior (light, dark, system)**

1. The preference has three values: light, dark and system. **Light is the default** when nothing is stored, even if the device is in dark mode.
2. It is saved in `localStorage` for instant loading and in `user_preferences` for signed-in users, so it follows them across devices. The server value wins at sign-in.
3. A tiny blocking script in the `<head>` of every page (marketing, auth and app) sets `data-theme` and the CSS `color-scheme` before first paint, so there is no flash of the wrong theme.
4. System mode follows the device live through a `prefers-color-scheme` listener. The browser's `theme-color` meta tag updates with the theme.
5. Illustrations and charts read the same tokens, so they switch automatically. Raster screenshots exist in both themes and only the active one is downloaded.

**Same quality in both themes**

- A CI test checks every semantic token pair: at least 4.5:1 for text and 3:1 for interface boundaries and focus rings. A failing pair fails the build.
- Focus rings are 2 px action-blue with an offset, visible in both themes. Charts never rely on color alone and use labels or patterns as well.
- Every page is screenshotted in both themes at all eight widths, 16 images per page, and compared with the approved baseline.
- Forced-colors mode and reduced motion are supported.

## Internationalisation

English is the default and the only language required at launch, but the whole application is built for many languages from the first commit. Adding Polish, German, French, Spanish or Norwegian means adding locale files and one line of configuration, with no restructuring.

**Framework and structure**

| Concern | Approach |
| --- | --- |
| Library | `i18next` with `react-i18next` and ICU message formatting, so plurals, gender and select cases are handled in the message, not in code |
| Files | `packages/i18n/locales/<language>/<namespace>.json`, with namespaces `common`, `marketing`, `auth`, `app`, `opportunities`, `analytics`, `competitors`, `settings` and `errors` |
| Loading | Only the active language and the namespaces a route needs are fetched, as hashed static files. English is the fallback for any missing key |
| Language registry | One configuration list holds each language's code, native name, `Intl` locale and an `enabled` flag. A language is switched on only when its translation is complete and reviewed |
| Keys | Semantic dotted keys such as `opportunities.filters.region.label`. Never the English sentence as key, never string concatenation |
| Formatting | `Intl` for dates, numbers, currencies, lists, relative time and sorting, so Polish plural forms and collation work correctly |
| Server messages | The API returns error codes with parameters, never sentences, and the client translates them |
| PDF exports | The Python engine renders them from the same locale files, in the user's language |

**Choosing the language**

1. The signed-in user's saved language (`user_preferences.language`).
2. A stored choice from a previous visit.
3. The language prefix on a marketing URL (`/pl/features`).
4. The browser's `Accept-Language`, matched to an enabled language.
5. English.

The marketing site uses URL prefixes with English at the root, which gives each language its own indexable pages with `hreflang`. The app has no prefix; its language comes from the profile and the switcher in settings. The `lang` attribute is always set.

**Built to survive real translation**

- Layouts tolerate roughly 35 percent longer text, which German needs. A pseudo-locale with expanded, accented text runs in development and CI to expose truncation and hard-coded strings.
- CI fails when an English source key is missing or unused. Other languages fall back to English and are reported.
- Machine drafts of interface text may speed up work, but a native speaker reviews each language before it is enabled. Polish goes first.
- Spacing uses logical CSS properties, which keeps a right-to-left language possible later at low cost.
- Deadlines are stored in UTC and shown in the user's time zone with the zone named.

**Procurement notice content keeps its original language**

The published text of a notice is authoritative and is never overwritten or hidden. A translation is a separate, labelled record.

| Column in `notice_texts` | Meaning |
| --- | --- |
| `notice_id`, `field` | The notice and which text it is (title, description, and so on) |
| `language` | BCP-47 language code of the text |
| `kind` | `published` for text exactly as the notice published it, `machine` for a generated translation |
| `source_language`, `engine`, `engine_version` | Provenance, filled for machine translations |
| `source_hash` | Hash of the published text it came from, so a changed notice invalidates the translation |
| `created_at` | When it was stored |

How the interface treats it:

- The default view is the published text, with an "Original, German" style badge showing its language.
- If the user's language differs, a "Translate" control appears. The translated view carries a persistent label such as "Machine translation from German" and a "Show original" toggle.
- Structured facts (deadlines, values, CPV codes, buyer names, identifiers, lot numbers) are shown as data and are never machine-translated.
- PDF exports include the label and keep the original text alongside any translation.
- Matching and scoring rely on language-neutral data (CPV, region, value, dates) first and on the published text per language. They do not depend on machine translations.
- Machine translation runs on demand as a queued job in the Python engine using open-source models and is cached. Check each model's licence: some well-known models forbid commercial use. Cloudflare's own AI translation is an option to evaluate, but I have not verified its limits or cost.

**Order of languages.** English at launch, then Polish, German, French, Spanish and Norwegian. Every page is tested in English, in the pseudo-locale and in each enabled language.

## Visual design, responsiveness and performance

The visual layer adds no infrastructure and no recurring cost. Everything is built from original or permissively licensed assets, ships as static files from Pages, and is designed mobile-first, so the phone layout is a first-class design rather than a shrunken desktop.

**Visual system**

| Element | Approach | Why |
| --- | --- | --- |
| Design tokens | One token set for color, type scale, spacing (4/8 px grid), radius, elevation, motion; light and dark themes | Keeps identity consistent across every page and device |
| Typography | One self-hosted variable font, subset to Latin and Latin Extended, `font-display: swap`, system fallback | Covers Nordic, Central and Eastern European names without a font CDN |
| Icons | One permissively licensed SVG icon set, tree-shaken, never icon fonts | Small, crisp at any density |
| Status indicators | Icon plus text plus color, never color alone: deadline (closing today, within 7 days, open, closed), match-score band, import health | Accessible and readable at a glance on a small screen |
| Hero illustration | Original SVG: a stylised Europe with tender signals converging on a profile | Communicates the product message instead of decorating |
| Industry illustrations | One consistent line style and a single accent, one per major CPV sector group (construction, IT, health, transport, energy, consulting) | Reinforces the sector filters users actually use |
| Onboarding and empty states | Short SVG set: no results, empty watchlist, no alerts, first import running, engine unavailable | Each one explains the state and offers the next action |
| Product screenshots | Generated by Playwright from the real app on seeded demo data, in device frames, exported as AVIF and WebP | Always match the shipped UI; no stock imagery |
| Asset registry | A manifest listing every visual with its purpose, alt text and licence | Enforces the rule that no image exists without a job to do |

**Maps and charts**

- **Europe map.** Built with `d3-geo` from pre-simplified TopoJSON at country and NUTS 2 level, served as static files. No map tile provider, no API key, no cost. Boundary data must be original, public domain (Natural Earth) or licensed for reuse with attribution (Eurostat GISCO); confirm the exact terms before launch.
- **Charts.** Small D3 modules (`d3-scale`, `d3-shape`) rendered as React SVG components, loaded only on analytics routes. They resize with their container, expose values through keyboard focus and a data-table fallback, and avoid heavy charting suites.
- **Small screens.** Maps switch to a tap-to-select country list with a compact map; charts drop secondary series and use larger touch targets before they shrink.

**Responsive behavior**

| Width | Class | Navigation | Content layout |
| --- | --- | --- | --- |
| 360, 390, 430 px | Phone (base styles) | Bottom tab bar with five destinations, full-screen search and filter sheets | Single column; tables become card lists |
| 768 px | Tablet portrait | Collapsed icon rail, expandable | Two-column where it helps; tables keep priority columns |
| 1024 px | Tablet landscape, small laptop | Full sidebar, collapsible | Two to three columns |
| 1280, 1440 px | Laptop, desktop | Full sidebar | Content capped at a readable width; side panels for detail |
| 1920 px | Large desktop | Full sidebar | Centered container with a maximum width; no stretched lines of text |

Rules that apply everywhere:

- Touch targets are at least 44 px; body text is at least 16 px, which also stops iOS Safari from zooming into form fields.
- Layout uses CSS grid, container queries and `dvh` units, with `env(safe-area-inset-*)` padding for iPhone notches and the home indicator.
- Wide tables never scroll the page. Dense analytics tables scroll inside their own container with a sticky first column; everything else collapses to cards.
- Every interactive element has a visible focus state, a semantic role and a keyboard path; contrast meets WCAG 2.2 AA.
- Motion is limited to short CSS transitions, and `prefers-reduced-motion` turns them off.

**Browser support.** The latest two versions of Chrome, Edge, Firefox and Safari on desktop, plus iOS Safari and Chrome on Android from the last two years. Features are chosen from what all four support, and anything newer sits behind progressive enhancement.

**Performance budget**

| Metric | Target |
| --- | --- |
| Largest Contentful Paint on a mid-range phone over 4G | Under 2.5 s |
| Cumulative Layout Shift | Under 0.1 (images carry width and height; reserved space for charts and maps) |
| Interaction to Next Paint | Under 200 ms |
| Initial JavaScript, landing page | Under 100 KB gzipped (prerendered static HTML, almost no JS) |
| Initial JavaScript, app shell | Under 170 KB gzipped, with routes, charts and maps split into lazy chunks |

Images are optimized at build time (for example with `sharp`), so no paid image service is needed: SVG by default, AVIF with WebP fallback for screenshots, `srcset` for sizes, `loading="lazy"` for everything below the fold, and eager loading plus a preload only for the hero. Hashed filenames are cached as immutable through the Pages `_headers` file. The landing page is prerendered at build time for speed and search; the signed-in app is the SPA.

**Testing**

- **Automated matrix.** Playwright runs every important page at 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px in Chromium, Firefox, WebKit and Edge, each in light and dark themes. Each run asserts there is no horizontal overflow (`scrollWidth` not greater than the viewport), runs axe-core accessibility checks, and stores screenshots for visual comparison.
- **Pages covered:** landing, dashboard, tender search, tender detail, match results, buyer and competitor analytics, map view, watchlist and alerts, exports, settings and admin, onboarding, and every empty and error state.
- **Performance gate.** Lighthouse CI on the landing page and dashboard in the pull-request pipeline, failing the build when a budget is exceeded.
- **Real devices.** Playwright's WebKit is not identical to Safari, so before launch each release candidate gets a manual pass on a physical iPhone, an iPad and an Android phone.
- **Mobile functionality check.** A scripted path (search, open a tender, save to watchlist, run a match, export a PDF) must complete at 360 px with touch input only.

**Where this lands in the phases.** The design tokens, app shell, navigation and the Playwright matrix belong in Phase 1, so every later page is built and tested responsively from its first commit. The landing page, illustrations and map arrive with Phases 2 and 3, and the analytics charts with Phase 4.

**Design questions, now resolved**

- Brand: an original identity is proposed under Brand identity.
- Interface languages: English first, then Polish, German, French, Spanish and Norwegian; see Internationalisation.
- Dark mode: required at launch with light as the default; see Design system and theming.
- Landing page: same Pages project as the app; see Site structure, routing and authentication.

## Sources

Checked on 2026-11-29.

- [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [TED API documentation](https://docs.ted.europa.eu/api/latest/index.html)

Items marked "confirm" (Workers Paid price, Access limits for the engine token, Containers pricing, EU location options, rate-limiting availability) were not verified here and need a check before implementation.
