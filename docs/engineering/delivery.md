# From a website review to a client handoff

Use a new project for client work. Orbit Platform and the default intake brief contain synthetic data. Do not enter credentials, personal submissions or confidential information in the workbench.

## Demonstration

1. Start the app with Node 24, `npm ci` and `npm run dev`. Open http://localhost:3000 and create a project from the project selector.
2. In Website Analyzer, submit a public page you may review. Check the final URL and source evidence. Use **Track this fix** on a failed check. Review the acceptance criteria under Requirements. Repeat the analysis after a change to compare checks on that URL. The five most recent reviews stay with the project.
3. For rendering metrics, open **Lighthouse measurements**. Import desktop and mobile Lighthouse JSON for the exact final page. Alternatively, explicitly send the public URL to Google PageSpeed Insights. Its network access, quota and results are independent of this app. Lab results do not establish real-user performance or accessibility conformance.
4. In Project Studio, describe a client inquiry form with budget and launch date. Choose an organization, theme and section order. Add a supporting page with a unique slug and choose numbered steps or paragraphs. Check the preview navigation before export. Use synthetic details in the local preview. For example, use Demo Client, demo@example.org and “Improve the checkout flow.” The preview never submits. Changing the organization or form settings updates the local project.
5. Sign in to export the full Next.js site. Extract the ZIP into an empty directory. Follow [the packaged guide](../../starters/intake/README.md). Use `bash setup.sh` and `npm start -- --port 3100` if the library is already listening on 3000. Submit the form once. Check for one new file under the configured private directory. An invalid request must create no file.
6. In Requirements, start a release, record the acceptance criteria and decisions, then mark each check verified only after adding a test run or other proof. Start a second release to keep the first run intact.
7. Under Client delivery, select Proposal, Handoff or Case study. Select the records to include and review the exact Markdown. Review open checks with the client before launch. Only verified work can support a case study. The skills view counts unique evidence strings per skill, based on your own records. Check redaction manually. The download stays on your device.

## What works and what still needs review

| Area | Available | Boundary |
| --- | --- | --- |
| Catalog | 102 source documents, 30 registered styles, 54 live definitions | 48 references have no live renderer. Public visibility depends on publication status. Native examples may need application behavior and styling. |
| Build Hub | Public HTML, React JSX and TSX component downloads | Other language references do not establish build support. |
| Project Studio | Configurable Next.js intake site, six optional supporting pages, shared navigation and public settings download | Page layouts cover intake, articles and steps. The exported server requires a persistent private directory and manual follow-up. |
| Delivery analysis | Manual and CSV production data, whole-week simulation, matched-horizon holdouts | Missing days count as zero. Direct GitHub import reads up to 90 public releases and 90 public workflow runs per refresh. Neither counts as a deployment. |
| Engineering | Dependency impact, 15 lifecycle worksheets, incident and debugging reviews, calculators, local developer tools | Relationships and worksheet content come from the engineer. |
| Project history | Explicit snapshots, comparison, restoration and account export | Requires Supabase migration 0004. History lists the latest 100 revisions and accepts snapshots up to 1 MB. Library collections and saved templates remain separate. |
| Client documents | Manual scope and estimates, selected evidence, masked links and emails | Redaction phrases match exact case. Review every export for confidential details, including metadata. |

## Storage and access decisions

- The active project is browser-local. It persists after sign-out. Project settings can remove local projects. Download a local backup before clearing site data. Restore a single-project backup as a new copy. If another tab has modified storage, preserve your work before reloading.
- Saving private history is explicit. A server-verified session and database ownership policies protect revisions. Version conflicts preserve the existing row. Opening a revision whose project already exists creates a separate local copy. Removing cloud history leaves local copies intact.
- Supabase is optional for guest workflows. Test migration 0004 against staging before rollout. Set the public Supabase URL and publishable key, configure the provider callback allowlist and set NEXT_PUBLIC_SITE_URL to the trusted app origin. Test recovery with an expiring link and two isolated test accounts. Verify sign-out, deletion, membership gates, export and restore before moving to production.
- Public URL checks use the server's constrained HTTP client. The optional Google request and public GitHub reads happen in the browser. No stored credentials or engineering notes are sent with those calls.

## Repeatable verification

Run `npm run inventory`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npx playwright install chromium` and `npm run smoke`. Local database tests use embedded PostgreSQL with two synthetic identities. Browser fixtures exercise sign-in gates, website-to-requirement conversion, evidence capture, redaction and downloads.

Use `npm run verify:intake` on Linux with Bash and unzip to generate a fresh ZIP outside the repo, install its locked dependencies, run its tests and type check, build it, then test keyboard access, automated accessibility rules, failure recovery and private file persistence in Chromium. The test uses port 3113 and prints the temporary output location. Use CHROMIUM_PATH for a locally installed Chromium executable.

For a failed site review, check that the page is public HTML and accessible without a session. For a failed PageSpeed request use a local Lighthouse file. If intake submissions return 503, check permissions, disk space and the service's private storage mount. Do not expose the data directory to solve a write failure.

Follow [the issue tracker](https://github.com/urbanjunglegoddess/digital-library/issues/23) for acceptance work and release dependencies.
