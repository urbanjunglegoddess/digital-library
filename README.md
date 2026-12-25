# Digital Library · Engineering workspace

## Build the Northstar demo

Use Node 24. From the repository root, run

```bash
npm ci
npm run build:demo
```

Open **`dist/northstar-demo.zip`** and read **START-HERE.md**. The ZIP contains a runnable Next.js intake site, an importable project, screenshots, a proposal, a handoff guide and a case study. The command uses synthetic data and works without Supabase keys, a browser or a Digital Library account.

To try the workspace, run `npm run dev` and choose **Open Northstar demo** under [Project history](http://localhost:3000/engineering/history). Sign in for downloads of complete sites through the web app. To test the working form, extract `client-intake.zip` outside this repository and run `bash setup.sh`, then `npm start -- --port 3100`. Open <http://localhost:3100>.

GitHub Actions builds and checks this package on pushes and pull requests. Open a successful **Verify Digital Library** run and download **northstar-demo** under **Artifacts**. Extract the GitHub wrapper to get the same demo ZIP. See [the demo guide](demos/northstar/START-HERE.md) for the test commands.

## Explore the workspace

Open `/` to review a website, track production changes and prepare an engineering report. The workspace works without credentials. **Orbit Platform** contains synthetic releases ending June 30, 2026. Use the project selector to start a blank project. Projects stay on this device until you explicitly save a private revision. Sign in for private history and complete project exports. Public component previews and code downloads remain available.

**[Walk through a client project](docs/engineering/delivery.md)** from URL review through requirements, a working intake site, verification and handoff. See the guide for feature limits and deployment prerequisites.

- **[Website Analyzer](/app/api/analyze/route.ts)** at `/engineering/analyzer` checks a public page and links detected elements to component specs. Paste a link on the overview or in the analyzer, filter findings, and download Markdown. The latest five reports per project are kept locally. Avoid private or signed URLs.
- **Deployments and Services** support manual entry, CSV import, service filters and CSV export. Choose a window or set its end date. Select a card for the formula, or a deployment for details and edits.
- **Forecast Lab** resamples whole weeks and shows a rolling backtest. **Reports** combines metrics, review suggestions and saved worksheet answers in Markdown.
- **Playbooks** cover architecture, API contracts, releases, incidents, testing, service objectives, migrations and UI reviews. **Calculators** model budgets, capacity, cost and queues. **Dev Tools** handles JSON, URL components and line diffs locally.
- **Library** retains the original landing page at `/library`, component specs, templates, playground, build hub and account routes. Press Ctrl/⌘ K in the workspace to find tools and components.

### Deployment data

Use one row per production deployment, a unique ID per project, UTC timestamps, and elapsed minutes from commit to production. Blank recovery indicates success. Enter a number (including zero) for changes that required intervention. The importer validates the complete batch before appending it.

```csv
id,deployed_at,service,change,lead_minutes,recovery_minutes
abc1234,2026-06-30T16:30:00Z,web,Add receipt page,92,
def5678,2026-06-30T18:15:00Z,api,Fix retry logic,35,12
```

The window ends on the latest recorded UTC day by default. Frequency includes zero days. Lead time and failed deployment recovery use medians. Change failure rate divides failed changes by all deployments. Service percentages measure successful deployments over the window. Strips show the most recent 36 outcomes per service in chronological order. Comparisons use the immediately preceding window. Incomplete data, including days without records, can bias the metrics and forecasts. See the [DORA guide](https://dora.dev/guides/dora-metrics-four-keys/).

### Website analysis scope

`POST /api/analyze` accepts JSON such as `{"url":"https://example.com"}`. The server fetches one public HTTP(S) document, revalidates up to four redirects, rejects non-public IP ranges, pins DNS results for direct connections and limits the HTML to 2 MB. It requests identity encoding with a ten-second network timeout. No user cookies are forwarded. Checks are heuristics on initial markup. HTML size excludes linked assets. JavaScript-only content, Core Web Vitals, keyboard behavior and visual accessibility still need browser testing.

For public deployments, enforce traffic limits and egress restrictions at the hosting layer. Leave `ANALYZER_TRUST_EGRESS_PROXY` unset for direct connections. Only set it to `1` on Node 24.5+ with a trusted HTTP_PROXY and HTTPS_PROXY that enforce public-only destinations and do not inject credentials. In that mode the proxy performs final DNS resolution.

Failures are explicit: an unknown or unreachable host, a timeout, a redirect loop, a private or non-HTML destination and an oversize page each return their own message (HTTP 422), and the route allows 20 reviews per minute per client (HTTP 429). `tests/fetch.test.mjs` drives all of these against a local fixture server, with DNS replaced so the real destination checks run on every hop.

### Themes

The 30 skins are defined once, as `--sk-*` tokens per `[data-style]` block in `styles/tokens.css`. `lib/styles.ts` registers them and the 0001/0002 migrations seed the same keys, names and order. `tests/themes.test.mjs` fails if any of the three disagree or a skin is missing one of the 17 required tokens.

`npm run themes` measures WCAG 2.2 contrast for six text pairs per skin (page, card, field, button, button hover, secondary text), compositing translucent colours and taking a gradient's weakest stop. Skins that fall short are written to `lib/theme-limits.ts` (`npm run themes -- --write`) and labelled **low contrast** in every style picker. `/reference/themes` renders each skin with its button in default, hover, focus and disabled states, a field and a card, beside the measured ratios. `browser-tests/themes.spec.ts` checks it at phone, tablet and desktop widths; screenshots are in `docs/engineering/themes-*.png`.

Optional `--sk-card-fg` and `--sk-field-fg` tokens set text colour on cards and fields when it differs from the page (Skeuomorphism's cream cards needed dark text).

### Accessibility

Intake, search, composition and export are tested with the keyboard alone, at 640 px and 320 px (200% and 400% zoom), with reduced motion, and under axe-core's WCAG 2.2 AA rules across 15 pages (`browser-tests/keyboard.spec.ts`, `browser-tests/a11y.spec.ts`). Results, fixes, and the manual screen-reader checks that still need a person are in [docs/engineering/accessibility.md](docs/engineering/accessibility.md).

### Loading, failure and recovery

Requests that can fail share one pattern: `lib/feedback.ts` classifies the failure, and `components/feedback/StatusNote.tsx` shows it. Busy and done are polite announcements. A failure is an alert that says what didn't happen and confirms the person's work is still on screen. It also offers one recovery control: **Retry** (offline, network or server error), **Sign in** (expired session, returning to the same page), or a prompt to fix refused input. Downloads count as done only once the whole file has arrived, so an empty or interrupted body is reported as a failure. The pattern covers the Build Hub and Template Hub exports, template save and delete, the Project Studio export and the Website Analyzer. The palette and Settings have their own Retry. `tests/feedback.test.mjs` covers the classifier and download rules. `browser-tests/feedback.spec.ts` simulates lost connectivity, expired sign-in, and failed and interrupted downloads, and checks that entered data survives each.

### Universal search

Press **Ctrl+K** (⌘K on a Mac) on any page, or use **Search everything** in either shell's rail, to search tools, hubs, components, dictionary terms, reference docs, playbooks, styles and starter templates by title, tag or language. Arrow keys move, Enter opens, Esc closes. The result count is announced to screen readers.

- **Index.** `/search-index.json` is generated at build time from published content only (`lib/workspace-index.ts`). It holds nothing per-user.
- **Your records.** When you are signed in, the palette also asks `/api/templates` and `/api/collections` for your own saved templates and collections. They stay in memory and are marked with a lock.
- **Offline.** The last good index is kept in localStorage (`dal.search-index.v1`). Without a network the palette says so and searches that copy. With no copy it offers Try again and a link to the Knowledge Hub.
- **Speed.** Ranking lives in `lib/engineering/find.ts`; `tests/search.test.mjs` checks that a query over 10,000 records takes under 100 ms. `/search` remains the server-side full-text search, linked from the palette when nothing matches.

### Saved work

The workbench keeps projects in `localStorage` (`lib/engineering/persist.ts`). A read never throws: unreadable or invalid data is copied to `dal.engineering.v1.recovery` before anything else, and if there is no room for that copy the original is left untouched and saves are refused. A write is all-or-nothing: when storage is full or blocked, the last good save stays and the change is kept in memory with a warning. A save is also refused when another tab changed the data first. A review is stored only after it matches the saved schema, so a rejected, truncated or offline analysis never replaces earlier reviews. Covered by `tests/persist.test.mjs` and `browser-tests/recovery.spec.ts`.

## Component library

The catalog contains 102 component documents across 30 registered styles. There are 54 live definitions and 48 reference-only entries. Build Hub exports HTML, JSX and TSX: each ZIP holds one self-contained component (native elements only, so React is its sole dependency), both stylesheets and a README. Invalid selections are rejected whole with a 422 that names every item and setting to fix; `tests/exports.test.mjs` type-checks and renders each target in an empty directory. Build Hub, Template Hub, the preview file list and the route all ask `lib/capabilities.ts` whether a selection can export, so a disabled button always shows the same reason the server would give; `browser-tests/exports.spec.ts` drives both hubs by keyboard and compares preview, file list and archive. Use Project Studio for the standalone Next.js intake application. Run `npm run inventory` for current coverage; the committed report is `docs/engineering/inventory.md`.

## Stack

- **Next.js** (App Router) + **React 19** + **TypeScript** (strict)
- **Tailwind CSS v4**, layered on top of the existing UJG design-token CSS
  (`styles/tokens.css`) — the tokens are not replaced
- **Supabase** — Postgres, Auth, Storage, Row-Level Security; search via
  `tsvector` + `pg_trgm`
- **Host:** Vercel (auto-deploys `main`)

## Quick start

Use Node 24 for development and tests.

```bash
npm ci
npm test
npm run dev                    # http://localhost:3000
```

For Supabase-backed catalog search, authentication and saved collections, also configure the database.

```bash
cp .env.example .env.local     # then fill in the real Supabase values
npm run db:push                # apply migrations
npm run db:seed                # load content/docs into Postgres
```

## Scripts

| Command               | What it does                                        |
| --------------------- | --------------------------------------------------- |
| `npm run build:demo` | Build the Northstar ZIP from repository files |
| `npm run verify:demo` | Rebuild, extract and test the packaged site with Chromium |
| `npm run dev`         | Start the dev server                                 |
| `npm run build`       | Production build                                     |
| `npm run start`       | Serve the production build                           |
| `npm run lint`        | ESLint (`next/core-web-vitals`)                      |
| `npm run check`       | Every pre-merge gate except the build: inventory, typecheck, lint, tests. CI, rollback and staged RLS: `docs/engineering/release.md` |
| `npm run typecheck`   | `tsc --noEmit` (strict)                              |
| `npm run db:status`   | Which migrations are applied                         |
| `npm run db:push`     | Apply pending migrations                             |
| `npm run db:seed`     | Port `content/docs` into Supabase (idempotent)       |
| `npm run db:seed:dry` | Report what seeding would change, write nothing      |
| `npm run verify:rls`  | Prove the row-level-security boundary still holds    |
| `npm run verify:app`  | Authenticated end-to-end smoke test (server must be running) |

## How the data flows

```
content/docs/*.mdx  ──(npm run db:seed)──>  Postgres  ──>  /search, /api/*
        │                                                        
        └──(build time)──>  152 generated pages
```

`content/docs/*.mdx` is the **authoring source of truth** — YAML frontmatter plus
the deep-spec Markdown body ported from ClickUp `838qa-81211`. It is what the
component detail pages render, statically, at build time.

Postgres is the **derived index**: seeding mirrors every doc into `components`,
`code_snippets`, `tags`, `references` and `component_styles` so the catalog can be
searched, filtered and joined to user data. Editing a doc means re-running
`npm run db:seed`.

That split is deliberate. Docs stay reviewable in git and render without a
database; search, collections and templates need a database and get one.

## Architecture notes

**Row-level security is the authorization boundary.** Route handlers and server
components do not re-check ownership in JavaScript — they query as the caller,
and the policies in `supabase/migrations/0001_init.sql` decide what comes back.
`npm run verify:rls` exercises that boundary from the outside (both the positive
paths and the negative ones: cross-user reads, forged inserts, privilege
escalation) and fails loudly if a policy stops working.

**One publication rule.** `lib/publication.ts` defines "published" (`built`,
`audited`, `reusable`). The MDX catalog, the sitemap, the Build and Template Hub
trays, the export allow-list and the dashboard all use it, and the RLS policies
apply the same list; `tests/publication.test.mjs` fails if the SQL and the code
drift apart, or if a search function bypasses RLS. Drafts never become static
pages; admins see them only through per-request, RLS-checked queries.
`browser-tests/boundaries.spec.ts` checks over HTTP that the sitemap lists exactly
the published docs, that unpublished URLs 404, that a stale or forged session is
treated as signed out, and that per-viewer responses are `private, no-store`
while catalog pages stay CDN-cacheable. Account APIs answer `503` with a reason
when Supabase is not configured instead of crashing.

**Static first.** The 102 component pages and the reference pages are prerendered.
Per-viewer fragments — the account block in the rail, "save to collection", the
preferred skin — hydrate against small JSON endpoints instead of forcing those
pages to render per request. Reading the session in `app/layout.tsx` would undo
this for the entire app; don't.

**Graceful degradation.** Every Supabase read returns `null` rather than throwing
when the database is unreachable, and callers fall back to the file-backed
content layer. A preview deploy with no env vars renders the catalog rather than
a 500.

## Environment

Set these in `.env.local` (git-ignored) and mirror them in the Vercel dashboard
(Production + Preview + Development). See `.env.example` for the annotated
template.

| Variable                        | Required | Notes                                              |
| ------------------------------- | -------- | -------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | yes      | Project URL                                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes      | Anon **or** publishable key; RLS-scoped             |
| `SUPABASE_SERVICE_ROLE_KEY`     | yes      | Service-role **or** secret key; bypasses RLS        |
| `SUPABASE_DB_URL`               | scripts  | Session pooler (port 5432) — used by the CLI scripts |
| `NEXT_PUBLIC_SITE_URL`          | prod     | Canonical origin; also enables search indexing       |
| `NEXT_PUBLIC_AUTH_OAUTH_PROVIDERS` | no    | e.g. `github,google` — must also be on in Supabase   |
| `WEBSEARCH_PROVIDER` / `WEBSEARCH_API_KEY` | no | `brave` or `tavily`; falls back to scoped links |

Supabase renamed its API keys (anon → publishable, service_role → secret). The
app accepts either spelling; `lib/env.ts` is the single place that resolves them.

The service-role key is used only by `lib/supabase/server.ts`
(`createAdminClient`) and the CLI scripts. Never import it into a client
component.

## Database migrations

| File                          | What it adds                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `0001_init.sql`               | Schema v1: all tables, enums, RLS policies, the 11 seed visual styles.                    |
| `0002_search.sql`             | `component_styles`, the 19 extended skins, `components.meta`, `search_components()`.      |
| `0003_assets_templates.sql`   | Asset ownership, the private `assets` Storage bucket, template timestamps, `preferences`. |
| `0004_project_revisions.sql` | Account-owned engineering project revisions and isolation policies. |

`npm run db:push` applies anything not yet applied, one transaction per file,
recording each in `public.schema_migrations`. It talks to Postgres directly over
the **session-mode pooler** (port 5432), so it needs neither Docker nor the
Supabase CLI — useful because the direct host `db.<ref>.supabase.co` is IPv6-only
and does not resolve on most networks, and transaction mode (6543) cannot run DDL.

The Supabase CLI still works if you prefer it:

```bash
supabase link --project-ref cmluzusujsbxscljszbn
supabase db push
```

> Do **not** point the CLI at any other Supabase project.

## API

| Route                     | Method            | Purpose                                            |
| ------------------------- | ----------------- | -------------------------------------------------- |
| `/api/analyze` | POST | Review public HTML |
| `/api/brief/suggest` | POST | Suggest components for a brief |
| `/api/projects` | GET/POST/DELETE | Owner-only project revisions |
| `/api/projects/demo` | GET | Member download of the fixed Northstar demo |
| `/api/projects/export` | POST | Member Next.js project download |
| `/api/health`             | GET               | Connection + seed state                             |
| `/api/search`             | GET               | Ranked full-text search with filters                |
| `/api/components`         | GET               | Catalog index with the same filters, ordered by name |
| `/api/collections`        | GET/POST          | A user's saved sets; toggle membership               |
| `/api/templates`          | GET/POST/DELETE   | Saved compositions                                   |
| `/api/templates/export`   | POST              | Public component source ZIP                            |
| `/api/assets`             | GET/POST/DELETE   | Storage uploads, served via signed URLs              |
| `/api/preferences`        | GET/PUT           | Per-account UI defaults                              |
| `/api/websearch`          | GET               | Web-search proxy                                     |
| `/api/account/export`     | GET               | Everything the account holds, as JSON                |
| `/api/auth/me`            | GET               | Viewer identity for the app shell                    |

### Health check

```json
{
  "status": "ok",
  "supabase": "connected",
  "seeded": true,
  "components": 98,
  "code_snippets": 601,
  "visual_styles": 30,
  "visual_styles_core": 11
}
```

## Project layout

```
app/
  layout.tsx  page.tsx  globals.css   # brand shell (palette + 4-font system + skins)
  (auth)/{login,signup}/              # sign-in surfaces + server actions
  auth/{callback,oauth,signout}/      # OAuth + email-link exchange
  account/  settings/                 # profile, collections, files, defaults
  knowledge/  knowledge/[slug]/       # the component catalog (prerendered)
  reference/  reference/[slug]/       # system-level reference docs
  search/                             # Postgres-backed search + filters
  build/  templates/  workspace/      # composer, template hub, playground
  portal/  dashboard/                 # ops surfaces
  api/…                               # route handlers (see table above)
  sitemap.ts  robots.ts  not-found.tsx
components/                           # app UI + the component-library package
lib/
  env.ts  site.ts  auth.ts  collections.ts  zip.ts
  content.ts  reference.ts  styles.ts  targets.ts  snippets.ts  composer.ts
  supabase/{server,client,middleware,queries,types}.ts
content/docs/*.mdx                    # 102 component specs — authoring source of truth
content/reference/*.mdx               # system reference docs
styles/                               # tokens.css + per-surface stylesheets
supabase/migrations/                  # schema
scripts/                              # db-push, seed, verify-rls
middleware.ts                         # session refresh + route protection
```

## Roadmap status

See [the delivery roadmap](https://github.com/urbanjunglegoddess/digital-library/issues/23) for milestone pull requests and outstanding acceptance work.
