# Quality and release gates

Roadmap #29. These are the checks that run before a change reaches `main`, and
what to do when something goes wrong after it has.

## On every pull request

`.github/workflows/verify.yml` runs two jobs. Neither job reads a secret, and
the Supabase variables are set to empty strings, so a pull request from anyone
builds and tests the public, MDX-backed site.

| Check | Steps | Fails when |
| ----- | ----- | ---------- |
| **Quality checks** | `npm ci` → `inventory` → `typecheck` → `lint` → `test` | the lockfile is out of sync, the inventory has an error finding, there is a type or lint error, or a unit test fails |
| **Build and browser smoke** | `npm ci` → `build` → `smoke` (Playwright) → `verify:demo` | the production build breaks, a browser check fails, or the Northstar demo archive is invalid |

If the browser job fails, it uploads Playwright's `test-results/` as an artifact.
When a branch receives a new push, the older run on that branch is cancelled.

**Make the checks blocking.** On GitHub, open Settings → Branches → `main` →
"Require status checks to pass", then add **Quality checks** and **Build and
browser smoke**. Until you do this, a red run is visible on the PR but does not
block the merge button. A repository admin has to make this change; no workflow
can do it.

**Run the same gates locally:**

```bash
npm run check          # inventory, typecheck, lint, unit tests
npm run build && CHROMIUM_PATH=/path/to/chromium npm run smoke
```

**Proof that each gate can fail.** `tests/gates.test.mjs` runs the real
type-checker, linter and test runner against broken fixtures in
`tests/fixtures/gates/` and expects each one to fail. The fixtures have a `.txt`
suffix and run in a temporary directory (or through stdin), so they are never
part of the normal run. The inventory gate has its own failing fixture in
`tests/inventory.test.mjs`. The same test also checks that the workflow keeps
every gate, reads no secrets and never uses `pull_request_target`.

## Staged RLS check (needs secrets)

`npm run verify:rls` signs in as two separate member accounts and checks 12
rules. Among them: anonymous visitors see only published rows, an owner can read
and write their own collections, the other member cannot, forged inserts are
refused, and new users are not admins. The script needs a service key, so it
never runs on pull requests.

- **Locally:** fill in `.env.local` for the staging project, then run
  `npm run db:status && npm run verify:rls`.
- **In GitHub:** run the workflow manually from Actions → "Staged RLS check" →
  Run workflow. It uses the protected `staging` environment, so a reviewer
  approves each run. The environment needs these secrets:
  `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`,
  `STAGING_SUPABASE_SERVICE_ROLE_KEY` and `STAGING_SUPABASE_DB_URL`.
  Never point it at production.

Run it after any migration that touches policies, and before each release.
`npm run verify:app` covers the same ground over HTTP against a running server.

## Dependency maintenance

`.github/dependabot.yml` opens weekly PRs for npm packages, with minor and patch
updates grouped together, and for GitHub Actions. Each one goes through the same
checks as any other PR.

Major versions of `next` and `@supabase/*` are ignored on purpose. Plan those as
upgrades and follow the official migration guide. Keep `@supabase/ssr` at 0.12
or later (see CLAUDE.md).

Once a month, run `npm audit --omit=dev` and fix high or critical findings in
their own PR.

## Rollback

1. **App code.** In the Vercel dashboard, open Deployments, find the last good
   production deployment and choose "Instant Rollback". Production is serving
   the old build again within seconds. Then revert the bad commit on `main`
   with a PR, so the next deploy does not bring the problem back.
2. **Content.** MDX is the source of truth. Revert the doc change, then run
   `npm run db:seed` so the search index matches again. The seed is idempotent.
3. **Database.** Migrations only move forward. To undo one, write a new
   migration that reverses it, prove it with `verify:rls` on staging, then run
   `npm run db:push`. Never edit an applied migration: `db-push` records a
   checksum for each one, never re-runs it, and reports an edited file as
   "changed since applied".
4. **Afterwards.** Add a test or fixture that would have caught the failure, in
   the same PR as the fix.
