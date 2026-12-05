# Technical Audit: Aditya S. Tawde Portfolio

- **Audit date:** 2026-12-06
- **Revision audited:** `89ed52e`, plus the fix commits listed in §12
- **Scope:** the whole repository (client, server, CI, deployment config, git history)
- **Method:** I read the source, ran the test suites, linter, type checker, production build and `npm audit`, ran a smoke test of the built server, and inspected the git history.

**Sources of evidence.** Each finding comes from one of three places, and I say which:
- a file and line in this repo
- a command I ran (output summarised)
- a git object (commit hash)

Assumptions and recommendations are labelled as such.

**What I could not verify:**
- the live Render and Vercel deployments and their environment variables
- the Neon database contents
- whether the leaked credentials have already been rotated
- GitHub issues, PRs and Actions run history
- `client/Dockerfile` and `client/nginx.conf`, which I only skimmed

---

## 1. Executive summary

This is a personal portfolio. A React 19 site is pre-rendered at build time and hosted on Vercel. It is backed by a small Hono + Drizzle API on Render's free tier, with Neon Postgres for storage and a server-rendered CMS at `/admin`. For its size the engineering is careful:
- typed config with production-required secrets
- bcrypt with constant-work login
- SameSite=Strict JWT cookie, CSRF and a strict CSP on the CMS
- ETag and short `Cache-Control`
- in-flight request de-duplication
- a build-time content snapshot, so the site renders even when the backend is asleep
- an SEO verification step in the build

Tests, lint, type-check and build all pass.

**The single most important finding is not in the code.** The repository is **public**. Its history contains a real `server/.env` with:
- the production Neon `DATABASE_URL` (user and password)
- Gmail app passwords
- the CMS admin password
- a Django `SECRET_KEY`

See §6, S-1. Deleting the file in `ef46b85` did not remove it from history, and the repo has a fork. Until those credentials are rotated, anyone can read and overwrite the database behind the site.

Other notable findings:
- **Out-of-date production dependencies with published advisories.** This includes a Hono router issue that can skip wildcard middleware, and the CMS auth guard is exactly such middleware. **Fixed in this audit** (§12, commit 2).
- **Dead or duplicated surface.** Seven public read endpoints, the JSON admin-auth API and a tech-stack many-to-many editor are no longer used by the site.
- **The README is inaccurate** in several places (§10).

**Verdict:** a well-built hobby/portfolio system that is production-reasonable for its scale once the leaked credentials are rotated. It is not a product, and its novelty is low (§8). Weighted score **5.7 / 10** (§11), held down mainly by the security finding. It rises to about **6.6** once the credentials are rotated.

---

## 2. Repository overview

| Item | Value |
|---|---|
| Purpose | Personal portfolio + contact form + self-hosted CMS |
| Visibility | Public on GitHub, 0 stars, 1 fork (`gh repo view`) |
| License | README says MIT, but **there is no LICENSE file** in the repo |
| Languages | JavaScript/JSX (client), TypeScript/TSX (server), CSS Modules + Tailwind 4 |
| Size | About 4.7k lines of first-party source and tests; largest file `server/src/admin/cms.tsx` (632 lines) |
| History | 133 commits, 2025-07-13 → 2026-12-05, one author (two identities: `adityatawde9699`, `Aditya Tawde`). Tags `v2.0.0`, `v2.1`. Only branch: `main` |
| Major rewrite | Django/DRF → Hono/Drizzle/Neon in `ae4082c` (2026-06-30) |

### Directory map (first-party)

```
client/            React 19 + Vite 7 site
  api/ping.js        Vercel serverless function that wakes the backend
  scripts/           fetch-content → prerender → verify-seo build pipeline
  src/components/    18 section/page components (CSS Modules)
  src/data/          content snapshot, normalisation (contentShape.js), SEO data
  src/hooks/         live-content context, scroll motion, page metadata
  src/services/      axios client: getContent, warmUp, sendContact
  src/test/          Vitest (happy-dom)
server/            Hono API + CMS
  src/app.ts         middleware, CORS/CSRF/CSP, routes, error handler
  src/admin/         server-rendered CMS (hono/jsx) + resource descriptors
  src/lib/           auth, cache, rate limit, sanitize, mailer, queries, content mapping
  src/db/            Drizzle schema, migrate, seed, dump/import, content.json
  drizzle/           2 SQL migrations
.github/workflows/ CI (build/test/lint) + keep-warm cron
render.yaml        Render blueprint; build runs migrate + seed on every deploy
docker-compose*.yml  local dev containers
```

---

## 3. Technology stack inventory

Versions are after the upgrade in §12. They were read with `npm ls`.

| Package | Version | Role | Assessment |
|---|---|---|---|
| **Client runtime** | | | |
| react / react-dom | 19.x | UI, `hydrateRoot` over prerendered HTML | Appropriate |
| axios | 1.20.0 | 3 HTTP calls (`services/api.js`) | **Redundant.** About 13 kB gz for three requests that `fetch` + `AbortSignal.timeout` would cover. Its retry interceptor is the only real feature used. |
| **Client build/test** | | | |
| vite | 7.3.8 | Bundler + SSR build | Appropriate |
| tailwindcss / @tailwindcss/vite | 4.1.18 | Utility CSS (alongside CSS Modules) | Two styling systems; acceptable, but pick one long-term |
| vitest | 4.1.12, happy-dom 21.0.4 | Unit tests | Appropriate |
| eslint 9 + react plugins | | Lint | Appropriate |
| **Server runtime** | | | |
| hono | 4.13.23 | HTTP framework, JSX for CMS | Good fit: small, fast cold start |
| @hono/node-server | 2.1.11 | Node adapter | Appropriate |
| drizzle-orm | 0.45.4 | Typed SQL | Appropriate |
| @neondatabase/serverless | 0.10.4 | HTTP Postgres driver | Fits a serverless DB with auto-suspend; **outdated major** (1.x exists), no advisory |
| bcryptjs | 2.4.3 | Password hashing | Fine (pure JS; cost 10) |
| nodemailer | 10.6.3 | Gmail SMTP notifications | Appropriate |
| dotenv | 16 | Env loading | Fine; Node 20.6+ has `--env-file`, so it could be dropped |
| **Server dev** | | | |
| typescript 5.7, tsx, drizzle-kit 0.31, vitest 4 | | Build, migrations, tests | `drizzle-kit` still pulls legacy `@esbuild-kit` (4 moderate dev-only advisories, see §6) |
| **Platform** | | | |
| Vercel (static + 1 function), Render free web service (Singapore), Neon Postgres, Gmail SMTP, GitHub Actions | | | Vendor lock-in is mild: Drizzle + Postgres is portable. The Neon HTTP driver and `db.batch` are Neon-specific (`server/src/lib/content.ts:423`). |

**Licensing:** every dependency is MIT/ISC/Apache-2.0-style, and none is copyleft. The repo itself needs a LICENSE file if the MIT claim in the README is meant.

---

## 4. Architecture assessment

### 4.1 Data flow (verified)

```
          build time (Vercel)                                     runtime
CMS ─► Neon ─► GET /api/portfolio/content/ ─► content.generated.json ─► prerender.mjs ─► static HTML
                                     (fetch-content.mjs, falls back to bundled projectData.js)
browser: static HTML ─► hydrateRoot ─► useLiveContent() ─► GET /content/ ─► swap in live CMS edits
         contact form ─► warmUp() on view/focus ─► POST /api/contact/ ─► Neon + fire-and-forget email
```

- `client/src/data/content.js:5` loads the build snapshot, with `bundledContent()` as the fallback.
- `client/src/hooks/usePortfolio.js:10-21` replaces it with live content after mount and keeps the snapshot on failure.
- `server/src/lib/content.ts` maps the DB rows to the site's own `SiteContent` shape (`rowsToContent`, `contentToRows`). `importContent` replaces everything in one Neon batch transaction (`content.ts:417-437`).

**Strengths**
- **Offline-tolerant by design.** The site is fully usable with the API down: prerendered HTML plus a bundled fallback. This is the right call for a free-tier backend that sleeps.
- **One read path.** The client needs one endpoint (`/content/`), with ETag, `max-age=60, stale-while-revalidate=600` and an in-process TTL cache that is cleared on every CMS write (`server/src/lib/cache.ts`). It also has in-flight de-duplication with a generation counter that prevents stale writes after a clear (`cache.ts:33-55`). That is a subtle detail done right.
- **Clear layering on the server.** Routes → `lib/queries.ts` / `lib/content.ts` → Drizzle schema. Config is centralised (`config.ts`).
- **Declarative CMS.** `admin/resources.ts` describes each resource and its fields, and one generic CRUD UI renders them all (`cms.tsx`). That keeps per-resource code near zero.

**Weaknesses / anti-patterns**

| # | Issue | Evidence | Why it matters |
|---|---|---|---|
| A-1 | **Two parallel read APIs.** The site reads only `/content/`. The seven older endpoints `/projects/`, `/skills/`, `/tech-stack/`, `/education/`, `/certifications/`, `/experience/` and `/all/` remain, and so does their serializer layer. | `server/src/routes/portfolio.ts:41-92`, `lib/queries.ts`, `lib/serialize.ts`; client calls: `services/api.js:159,171,178` only | Double maintenance, a larger attack surface, and README docs that describe the unused API (§10). |
| A-2 | **Two admin login implementations.** JSON `/api/admin/login|logout|status` duplicates the CMS form login. No client code calls the JSON API. | `server/src/routes/admin.ts`, `server/src/admin/cms.tsx:333-356` | Same as A-1, plus a second brute-force target (both share `loginLimiter`, which mitigates this). |
| A-3 | **Dead many-to-many tech-stack path.** The `hasTechStack` flag is no longer set on any resource since `d9c106f`; projects now use the `techList` JSON column. The `syncTechStack` code, the editor UI and the `project_tech_stacks` join still exist. | `cms.tsx:276-282,480,502,549,571,598`; `resources.ts:45`; `queries.ts:44-52` still joins it for the unused `/projects/` | Dead code that looks live. (In my first pass I misread it as a non-atomic write bug.) |
| A-4 | **Hardcoded catalogue in the data layer.** `getProjectVisibility` hardcodes a GitHub-repo→site-id map, including `leger → ledger`. It is used only by the unused `/all/`. | `server/src/lib/queries.ts:73-94` | Business data in code; silently wrong when a repo is renamed. |
| A-5 | **Three copies of the content.** `client/src/data/projectData.js` (228 lines), `server/src/db/content.json` (990 lines) and the DB. | `contentShape.js` falls back to `projectData.js`; `seed.ts` imports `content.json` | They drift. The bundled fallback can show old copy if the build cannot reach the API. |
| A-6 | **Process-local state.** The cache and the rate limiters live in memory. | `lib/cache.ts`, `lib/rateLimit.ts` (comment acknowledges it) | Fine for one Render instance. Breaks rate limiting and cache invalidation with more than one instance (§7). |

### 4.2 Database

- There are 9 tables (`server/src/db/schema.ts`), all with serial primary keys, a unique `projects.slug` and `admin_users.username`, and cascading FKs on the join table.
- Lists such as `techList`, `notes` and `flow` are stored as `jsonb`, which is pragmatic for this size.
- There are no indexes beyond PK/unique. With at most a few dozen rows per table, none are needed.
- Migrations are generated by drizzle-kit (2 files) and run on every Render deploy, followed by `seed`. `seed` only fills an empty DB and re-syncs the admin password from env (`server/src/db/seed.ts:18-40`). That is idempotent and sensible.

### 4.3 Auth

- There is a single admin user, and its password is re-hashed from `ADMIN_PASSWORD` on every deploy.
- Login is constant-work (`checkCredentials` with a dummy hash, `lib/auth.ts:32-43`) and rate limited to 10 attempts per 15 minutes per IP.
- The session is an HS256 JWT in an `httpOnly`, `SameSite=Strict`, `Secure` (in production) cookie with an 8-hour TTL. There is no server-side revocation: logout only clears the cookie (`auth.ts:65-67`).
- `JWT_SECRET` and `ADMIN_PASSWORD` are required in production. Development falls back to `dev-insecure-jwt-secret` and `admin`/`admin` (`config.ts:30-32`).

### 4.4 Error handling and observability

- There is a global `onError` that returns a generic 500 and logs the error (`app.ts:93-97`), and `notFound` returns JSON.
- Email is fire-and-forget with logged failures (`lib/mailer.ts`).
- Logging is plain `console.*` plus `hono/logger`. There are no request IDs, structured logs, metrics or error tracking. That is acceptable at this scale, but a Render log search is the only diagnostic tool.
- The health endpoint deliberately skips the DB so Neon can suspend, and `?db=1` adds a DB check (`app.ts:66-79`).

---

## 5. Feature implementation verification matrix

| Feature | Claimed in | Actual implementation | Evidence | Status |
|---|---|---|---|---|
| CMS for projects, skills, certifications, experience, education | README | Generic CRUD over resource descriptors; also current-work and a read-only message inbox | `server/src/admin/cms.tsx`, `resources.ts` | Fully implemented |
| CMS edits visible without redeploy | code comments | `cacheClear()` on every write + client live fetch + 60 s CDN max-age | `cms.tsx:574,601,612`; `usePortfolio.js` | Fully implemented |
| Contact form → DB + email + rate limit | README | Validation, HTML rejection, insert, async email, 5/h/IP | `server/src/routes/contact.ts`, `lib/mailer.ts` | Fully implemented (no spam/bot protection beyond the IP limit) |
| "One aggregated `/api/portfolio/all/` request" | README | Endpoint exists, but the **client uses `/content/`**, not `/all/` | `routes/portfolio.ts:76`; `services/api.js:159` | Implemented, unused |
| Response caching, ETag/304, gzip/br | README | In-memory TTL cache, `etag()`, `compress()` | `app.ts:21`, `routes/portfolio.ts:31-39` | Fully implemented |
| Project filtering by category and featured status | README | Category filter is **client-side** on `/archive`. The server `?category`/`?featured` filters are unused | `client/src/components/ArchivePage.jsx:9-14`; `routes/portfolio.ts:41-49` | Partially implemented (as claimed via the API) / Fully implemented (as a UI feature) |
| "Animated UI with Framer Motion" | README | **Framer Motion is not a dependency.** Motion is a custom IntersectionObserver hook plus CSS | `client/package.json`; `hooks/useScrollMotion.js`; `styles/animations.css` | Not implemented as claimed (custom motion exists) |
| Pre-rendered, SEO-verified pages | (not in README) | SSR build + prerender of 11 routes + sitemap/metadata checks fail the build | `client/scripts/prerender.mjs`, `verify-seo.mjs`; build output | Fully implemented |
| Keep-warm backend | workflow + `api/ping.js` | GitHub cron every 10 min + on-view `warmUp()` + Vercel function | `.github/workflows/keep-warm.yml`; `Contact.jsx:20-22` | Fully implemented (see reliability note R-3) |
| Docker / Docker Compose | README | Multi-stage non-root server image with HEALTHCHECK; compose for dev | `server/Dockerfile`, `docker-compose.yml` | Implemented (client image not reviewed in depth) |
| CI/CD | README | Build + test (server), lint + full build + test (client) on push/PR | `.github/workflows/ci.yml` | Fully implemented; no deploy step (Render/Vercel deploy on push) |
| MIT license | README | No LICENSE file | `git ls-files` | Not implemented |

---

## 6. Security audit

Severity is my judgment of likelihood × impact for this deployment.

| ID | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| **S-1** | **Critical** | **Production credentials in public git history.** `server/.env` was committed and edited across several commits, then untracked. History still contains: `DATABASE_URL` for `ep-long-butterfly-…ap-southeast-1.aws.neon.tech` (with password), `EMAIL_HOST_PASSWORD` and `MAIL_PASSWORD` (Gmail app passwords), `ADMIN_USERNAME`/`ADMIN_PASSWORD`, `SECRET_KEY` (Django). | Commits `8120373`, `1cda5d0`, `a5a5615`, removed in `ef46b85`. `git log -p -- server/.env` (values not reproduced here). Repo is public with 1 fork. | **Rotate first, today:** (1) reset the Neon role password, or create a new role and drop the old one, and update `DATABASE_URL` on Render and in any Vercel build env; (2) revoke both Gmail app passwords in the Google account and create new ones; (3) change `ADMIN_PASSWORD` on Render (seed re-hashes it on the next deploy); (4) the Django key is dead, so no action. **Then, optionally,** purge history with `git filter-repo --path server/.env --invert-paths` and force-push. This cannot reach the existing fork or clones, which is why rotation is the real fix. Add a secret scanner (GitHub secret scanning / push protection, or `gitleaks` in CI). |
| S-2 | High → **fixed** | Outdated production dependencies with advisories: **hono ≤4.13.15** (RegExpRouter can skip wildcard middleware for some route sets and encoded line terminators, which matters because `cms.use('*', requireAdmin())` guards the CMS at `cms.tsx:364`; also the `csrf()` `text/ping` gap and a `parseBody` nesting DoS); **drizzle-orm <0.45.2** (identifier escaping SQLi; *not* reachable here, because identifiers come from code, not input); **nodemailer ≤10.1.3** (several addressparser DoS and recipient-confusion issues; the `replyTo` comes from user input); **@hono/node-server ≤2.1.2**. | `npm audit --omit=dev` before: 4 packages (2 high, 2 moderate). After commit 2: **0**. A smoke test of the built server confirmed `/admin/projects` and `/admin/projects%0a` both redirect to login. | Done. Add `npm audit --omit=dev --audit-level=high` to CI, and Dependabot or Renovate. |
| S-3 | Medium | **Contact form spam.** The only control is 5 requests/hour/IP, held in memory and reset on every deploy or restart. There is no CAPTCHA, honeypot or minimum fill time. Each accepted message is stored and emailed. | `routes/contact.ts:17,56-59` | Add a hidden honeypot field + a minimum time-to-submit check (zero UX cost). Consider Cloudflare Turnstile if spam shows up. Cap stored rows per day. |
| S-4 | Low | **Client IP trust order.** `cf-connecting-ip` / `true-client-ip` are trusted unconditionally. On Render these are set by its Cloudflare edge. On any host without such an edge (Docker compose, another PaaS) a client can set them and dodge both rate limiters. | `lib/rateLimit.ts:57-66` | Make the trusted header configurable (`TRUSTED_IP_HEADER`) and fall back to the socket address. |
| S-5 | Low | **No session revocation.** A stolen admin JWT is valid for up to 8 h. Logout does not invalidate it, and rotating the admin password does not either. | `lib/auth.ts:16,65-67` | Add a `tokenVersion` column on `admin_users`, include it in claims and bump it on password sync or logout. Or rotate `JWT_SECRET` on deploy. |
| S-6 | Low | **CMS CSP allows inline event handlers** (`script-src-attr 'unsafe-inline'`), needed by the inline `oninput`/`onclick` handlers. hono/jsx escapes interpolated values, so I found no injection point. But if one appears, inline handlers would execute. | `app.ts:61`; `cms.tsx:441,462` | Move the two handlers into one small static script with a hash or nonce and drop `'unsafe-inline'`. |
| S-7 | Low → **fixed** | Contact submitter's name written to logs (PII in third-party log storage). | `routes/contact.ts:78` (before) | Done: logs the id only (commit 3). |
| S-8 | Low | Unused authenticated and public endpoints increase the attack surface (A-1, A-2). | see §4 | Remove them (P2). |
| S-9 | Info | Dev-only advisories remain in `server` devDependencies: legacy `@esbuild-kit/*` pulled in by `drizzle-kit` (esbuild dev-server CORS issue, 4 moderate). They do not ship in the runtime image (`npm ci --omit=dev` in the `server/Dockerfile` runner stage). | `npm audit` (full) after upgrade | Track drizzle-kit releases. No runtime exposure. |
| S-10 | Info | Google site-verification file still present (`client/public/googled157d1b94b84ee5e.html`), although `b615b1c` says it was removed. Harmless, but confirm it is intended. | `git ls-files` | — |

**Checked and found sound:**
- **SQL injection:** every query goes through Drizzle builders. The only raw SQL is `select 1`.
- **XSS:** React escapes on the client. hono/jsx escapes on the server, and the only `dangerouslySetInnerHTML` uses are static constants (`cms.tsx:160,164`).
- **CSRF:** the Origin host is checked on `/admin/*` and `/api/admin/*` (`app.ts:48-56`), on top of the SameSite=Strict cookie. It is tested in `server/test/app.test.ts:135-163`.
- **CORS:** an allow-list with no credentials.
- **Security headers:** `secureHeaders`, HSTS in production, and Vercel headers (`client/vercel.json`).
- **Containers:** non-root, multi-stage, with a healthcheck (`server/Dockerfile`).
- **Other:** there are no file uploads, and no deserialization of untrusted formats beyond JSON.

---

## 7. Code quality report

**Positives:**
- Consistent module boundaries.
- Comments explain *why* rather than *what*: rate-limit IP choice, health check versus Neon suspension, cache generation counter.
- Strict TypeScript compiles cleanly, and ESLint is clean.
- Small functions.
- Constant-work login.
- Graceful shutdown (`server/src/index.ts`).

| Area | Finding | Evidence |
|---|---|---|
| Typing | The CMS layer is typed `any` throughout (`table: any`, `c: any`, `created: any`), so the resource descriptors are not checked against the schema. A typo in a `Field.key` only fails at runtime. | `admin/resources.ts:42`; `cms.tsx:208,255,289,564` |
| Validation | Hand-written validators (`contact.ts:23-54`, `resources.ts:coerceField`) instead of a schema library. They are fine at this size but duplicate the type information. | — |
| Sanitizer | **Fixed:** the tag regex used to reject legitimate text containing `<` (e.g. `x<5ms`, `I <3 this`). | `lib/sanitize.ts:12` (before); `server/test/sanitize.test.ts` |
| Dead code | **Removed:** `client/src/hooks/useApi.js` + `hooks/index.js` (only imported by their own test). **Still present:** A-1 to A-4. | — |
| Leftovers | **Removed:** `.python-version` and `setup_env.ps1`, left over from the Django era. The script was not valid PowerShell (`if not Test-Path`). | — |
| Formatting | JSX is compressed onto very long lines (e.g. `App.jsx:29-36`, `Archive.jsx:10`), which hurts reviewability. There is no Prettier config. | — |
| Repo hygiene | Two résumé artefacts at the repo root (`Aditya_Tawde_Resume.docx`, `Aditya_Tawde_Resume_Review_and_Draft.md`) besides `client/public/Aditya_Tawde_Resume.docx`. There is also a stray `client/src/assets/react.svg` and `client/public/vite.svg`. | `git ls-files` |
| Commit hygiene | Several meaningless messages (`hi` ×2, `issue fix`, `Update .env`) and two author identities. | `git log` |

### Testing

- **Server:** 33 tests in 4 files after this audit. They cover health, contact validation, rate limiting and the XFF hop choice, admin auth lockout, CSRF, CSP, CORS, the cache, resource coercion, content mapping and the sanitizer.
- **Client:** 19 tests in 5 files. They cover App render, routes, Contact, API config and content normalisation.
- **Gaps:**
  - CMS create/update/delete handlers have **no tests** (the DB is mocked, and only the login paths are exercised).
  - There is no coverage measurement or gate.
  - There are no end-to-end or visual tests (a Playwright smoke test over the prerendered pages would be cheap).
  - The DB is always mocked, so migrations and Drizzle queries never run in CI against a real Postgres.

---

## 8. AI/ML assessment

**Not applicable to this codebase.** The repository contains no model code, training, inference, embeddings, retrieval or LLM calls.

The site *describes* AI/ML projects in other repositories (`client/src/data/projectData.js`, `server/src/db/content.json`), for example RAG and agents, PDS4 image registration, and an expense tracker with anomaly detection. Those claims are marketing copy about code that is not in this repo, so I could not verify them here. A separate audit of those repositories would be needed. Recommendation: every case study should link to source or evidence, and the CMS already has `githubLink` and `sourceNote` fields for that.

---

## 9. Performance and scalability

**Measured:**
- The client build succeeds. The SSR bundle is about 94 kB, and 11 routes are prerendered.
- Server cold start is dominated by Render's wake-up (30 s+ per the comments), not by app code. The built server answered `/api/health/` within about 1.5 s of spawn locally.

**Design-level observations:**
- **Read path:** `getContent()` runs 6 `select *` queries in parallel over HTTP (`content.ts:401-411`). It runs once per TTL per instance thanks to `cached()` and in-flight de-duplication. Queries are O(rows); there is no N+1 (`queries.ts` stitches joins in memory).
- **Browser:** the prerendered HTML paints without JavaScript or the API, the content fetch is a single request, and assets are immutable-cached (`vercel.json`). `axios` is the only avoidable bundle weight (about 13 kB gz).
- **Concurrency:** Node single process. The CPU-heavy parts are bcrypt (cost 10, only on login) and the `DUMMY_HASH` computed at import (`auth.ts:34`), which adds about 50–100 ms to every cold start. That could be lazy.
- **Horizontal scaling:** blocked by A-6. Two instances would each keep their own cache (CMS edits invalidate only one) and their own rate-limit buckets. To scale out, move both to Redis/Upstash, or to Neon itself for the limiter, or keep 1 instance. Today's traffic makes this academic.
- **Reliability R-1:** the build depends on reaching the API. It falls back to the bundled `projectData.js`, so a build during a backend outage silently ships stale content (A-5).
- **Reliability R-2:** Render free tier: sleeps, 750 h/month, Singapore region only (latency for non-Asian visitors on the live fetch, though the prerendered page hides it).
- **Reliability R-3:** GitHub disables scheduled workflows in public repos after **60 days without repository activity**, so the keep-warm cron will silently stop if the repo goes quiet. `api/ping.js` plus Vercel cron or an external uptime monitor would be more durable.

---

## 10. Technical debt inventory

| # | Debt | Location | Cost of leaving it |
|---|---|---|---|
| TD-1 | Unused public read endpoints + serializers (A-1) | `routes/portfolio.ts`, `lib/queries.ts`, `lib/serialize.ts` | Maintenance + attack surface |
| TD-2 | Unused JSON admin auth API (A-2) | `routes/admin.ts` | Same |
| TD-3 | Dead many-to-many tech-stack editor and join (A-3) | `cms.tsx`, `resources.ts`, `schema.ts` (`project_tech_stacks`, `tech_stacks`) | Confusing; misleading to future readers |
| TD-4 | Hardcoded repo catalogue (A-4) | `queries.ts:73-94` | Silent breakage on rename |
| TD-5 | Three copies of the content (A-5) | `projectData.js`, `content.json`, DB | Drift; stale fallbacks |
| TD-6 | README inaccuracies: Framer Motion (not used); `/all/` as the load path (it is `/content/`); API table lists unused endpoints and omits `/content/`; MIT with no LICENSE; "Django settings contract" comment in `config.ts:6` | `README.md`, `server/src/config.ts` | Misleads reviewers and recruiters (the audience of this repo) |
| TD-7 | `any`-typed CMS layer | `admin/*` | Runtime-only errors |
| TD-8 | Hardcoded deployment URLs in 3+ places | `config.ts:57`, `render.yaml`, `keep-warm.yml`, `api/ping.js:4` | Renaming the service means editing several files |
| TD-9 | Root-level résumé artefacts, stray SVGs | repo root, `client/public`, `client/src/assets` | Clutter |

---

## 11. Weighted technical scorecard

Scores are 0–10; 5 means adequate for its purpose and 8+ means exemplary. Weights reflect what matters for a small public web app that holds credentials and personal data.

| Dimension | Weight | Score | Rationale |
|---|---|---|---|
| Security | 15 | **4.0** | The app-level controls are good (≈8), but S-1 (live DB and mail credentials in a public repo) caps this until rotation. Dependency advisories are now fixed. |
| Architecture | 12 | 7.0 | Snapshot + prerender + live-refresh is well chosen. Docked for the duplicate APIs, dead paths and three content copies. |
| Code quality | 12 | 6.5 | Clean, commented, strict TS. `any` in the CMS, compressed JSX and hand-rolled validation. |
| Testing | 10 | 5.5 | 52 passing unit tests on the security-relevant paths. No CMS CRUD tests, no coverage, no e2e, never runs against a real DB. |
| Maintainability | 10 | 6.0 | Small and readable. Dead code and content duplication add drag. |
| Product readiness | 10 | 7.0 | Deployed, SEO-verified, resilient to backend sleep, and has a CMS. Depends on the free-tier sleep workaround. |
| Performance | 8 | 8.0 | Static-first, one cached request, ETag, compression, no N+1. |
| Documentation | 8 | 5.0 | Setup docs exist, but the README is materially wrong in places (TD-6), and there is no architecture note. |
| Scalability | 8 | 5.0 | Single-instance by design (in-memory cache and limiter). Fine for the load, but it cannot scale out as is. |
| Innovation | 7 | 3.0 | Well-executed standard patterns; nothing novel (see below). |
| **Weighted overall** | 100 | **5.7** | Σ(weight × score)/100 = 572/100. With S-1 resolved (Security → 8.0), it becomes **6.6**. |

**Product and competitive view.** The problem is personal presentation plus editable content without redeploys. The alternatives are a static site generator with a git-based CMS (Astro + Decap/Tina), a hosted headless CMS (Sanity, Contentful), or a site builder. The custom stack's real advantages are full control and a portfolio piece that demonstrates backend skill. Its costs are running and securing a backend and DB for a page that changes a few times a month. As a showcase that trade-off is defensible. As a product it has no commercial angle, and it should not be presented as innovative. The genuinely well-thought details are the free-tier engineering (DB-free health check, snapshot fallback, warm-up on contact focus).

---

## 12. Prioritised improvement roadmap

### Done in this audit (committed under the repo owner's name)

1. `chore(deps)` upgraded the server production dependencies: hono 4.13, @hono/node-server 2.1, drizzle-orm 0.45, nodemailer 10.6. It also brought drizzle-kit, @types/nodemailer, vitest and the client dependencies (vite 7.3.8, happy-dom 21, transitive ws/cross-spawn/follow-redirects) up to date. `npm audit --omit=dev`: server 4 → **0**; client 8 → **0** (full audit).
2. `fix:` the sanitizer accepts `<` in plain text (new tests); contact logs no PII; removed the dead client hooks and the Python leftovers.

**Verification:**
- server `tsc` clean, 33/33 tests
- client lint clean, 19/19 tests, full build including prerender + SEO checks
- smoke test of the built server: health 200, CMS routes redirect to login

**Follow-up (2026-12-06):** A-1, A-2 and A-4 are done. The seven unused `/api/portfolio/*` read endpoints, the `/api/admin/*` JSON auth API, `lib/queries.ts`, `lib/serialize.ts` and the hardcoded catalogue were removed. The README API table now matches the code. Tests cover the CMS form login and check that the removed routes return 404.

**Follow-up (2026-12-06), P1 done:**
- CI fails on high/critical `npm audit` findings in production dependencies, and Dependabot is configured.
- README corrected, and a `LICENSE` added (MIT for code; personal content excluded).
- 20 CMS route tests added (`server/test/cms.test.ts`): access, validation, duplicates, create, update, delete, cache clearing, escaping.
- Contact form gets a honeypot and a minimum fill time; bot submits are answered with a normal 201 but nothing is stored or emailed.
- The keep-warm workflow re-enables itself monthly so GitHub's 60-day inactivity rule cannot switch it off.
- An external uptime monitor is still worth adding (manual).

### P0: Critical

| Problem | Evidence | Solution | Files | Benefit | Complexity |
|---|---|---|---|---|---|
| Leaked production credentials (S-1) | §6 S-1 | Rotate the Neon password, Gmail app passwords and admin password now. Then optionally `git filter-repo` + force-push. Enable GitHub secret scanning with push protection. | Render/Vercel env; Google account; Neon console | Closes a full read/write compromise of the site's data and mailbox | Low (30 min, manual) |

### P1: High

| Problem | Evidence | Solution | Files | Benefit | Complexity |
|---|---|---|---|---|---|
| No guard against future vulnerable dependencies | S-2 recurred silently | Add `npm audit --omit=dev --audit-level=high` to both CI jobs + Dependabot (npm, weekly, grouped) | `.github/workflows/ci.yml`, `.github/dependabot.yml` | Advisories surface in PRs | Low |
| README misstates the stack and API | TD-6 | Rewrite the features, stack and API sections to match the code; add `LICENSE` (MIT) | `README.md`, `LICENSE`, `server/src/config.ts:6` | Accurate first impression for reviewers | Low |
| CMS CRUD untested | §7 Testing | Route tests for create/update/delete with a mocked db, covering FieldError, duplicate slug → 400 and cache clear | `server/test/` | Protects the only write path | Medium |
| Contact spam exposure | S-3 | Honeypot + min-fill-time check on client and server | `client/src/components/Contact.jsx`, `server/src/routes/contact.ts` | Cuts bot spam at no UX cost | Low |
| Keep-warm cron can silently stop | R-3 | Add an external uptime monitor, or Vercel cron calling `api/ping` | `client/vercel.json` | Reliable warm backend | Low |

### P2: Medium

| Problem | Solution | Files | Complexity |
|---|---|---|---|
| Unused endpoints, admin JSON API, dead many-to-many path, hardcoded catalogue (A-1 to A-4) | Delete them, plus a migration dropping `project_tech_stacks`/`tech_stacks` once confirmed unused. Shrink the README API table. | `routes/portfolio.ts`, `routes/admin.ts`, `lib/queries.ts`, `lib/serialize.ts`, `admin/cms.tsx`, `admin/resources.ts`, `db/schema.ts`, new migration | Medium |
| Three copies of the content (A-5) | Make `content.json` the only bundled fallback (the client can import it at build time) and delete `projectData.js`. Fail the build if the CMS fetch fails in CI production builds rather than silently shipping the fallback. | `client/src/data/*`, `client/scripts/fetch-content.mjs` | Medium |
| `any` across the CMS | Type `Resource` generically over Drizzle tables (`Field<keyof T['$inferInsert']>`) | `admin/resources.ts`, `admin/cms.tsx` | Medium |
| No session revocation (S-5) | `tokenVersion` claim | `lib/auth.ts`, `db/schema.ts`, `db/seed.ts` | Low |
| IP header trust (S-4) | Configurable trusted header | `lib/rateLimit.ts`, `config.ts` | Low |
| Inline handlers in the CSP (S-6) | Static script + hash | `admin/cms.tsx`, `app.ts` | Low |
| axios for 3 calls | Replace with `fetch` + a small retry helper | `client/src/services/api.js` | Low |
| Long single-line JSX | Add Prettier + format | client | Low |

### P3: Future

- Playwright smoke test over the prerendered routes, plus axe accessibility checks in CI.
- An integration test job against Postgres (a service container) that runs migrations and the real queries.
- Structured logging with request IDs, and optional error tracking (Sentry free tier).
- If the backend should stop sleeping or scale out: move the cache and limiter to Upstash Redis, or replace the Render service with Vercel/Cloudflare functions (Hono runs on both unchanged), which removes the keep-warm machinery entirely.
- Consider retiring the bespoke backend for a static + git-CMS setup if maintenance cost ever outweighs its value as a showcase.

---

## 13. Multiple-repository comparison

Not applicable: one repository was provided. Inside it, `client/` and `server/` are independently deployable packages with no shared code. The content shape is defined twice: `client/src/data/contentShape.js` normalises what `server/src/lib/content.ts` produces. A shared JSON Schema, or a small `shared/` package with the `SiteContent` type and a validator, would remove that duplication and catch contract drift at build time.

---

## 14. Final verdict and strategic recommendations

1. **Rotate the leaked credentials today (P0).** Nothing else in this report matters as much.
2. **Keep the architecture.** Static-first with live CMS refresh is the right shape for a free-tier backend, and the security engineering inside the app is above average for a portfolio.
3. **Subtract before adding.** The best next work is removal: unused APIs, the dead many-to-many path, duplicate content copies and README claims that aren't true. A smaller, accurate system is a better portfolio piece than a larger one with dead paths.
4. **Automate the guard rails** (audit in CI, Dependabot, secret scanning) so that the problems found here are caught automatically next time.
