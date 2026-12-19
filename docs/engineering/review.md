# Release review

Run `npm run inventory` to enumerate app entrypoints, API handlers, UI modules, deployment scripts, migrations, package versions, registered styles, generator support and catalog gaps. The initial review covered 102 documents and seven live definitions. A static inventory does not prove runtime coverage.

| Finding | Verification and disposition |
| --- | --- |
| Generated React imports point outside the ZIP | Native element generation, syntax and validation fixtures in #25 |
| Unsupported output and disabled download | Shared capability checks and an actual download in #26 |
| Static draft visibility and viewer-specific caching | Filter MDX and avoid shared search results in #27 |
| Storage conflicts, malformed snapshots and URL review limits | Preserve originals on parse and revision conflicts. Require edge limits for public traffic in #28 |
| Missing automated release checks | Node 24 build and Chromium smoke tests in #29 |
| Most catalog entries have documentation only | Track implementation independently of publication in #42 |

For each PR use Node 24, clean install, run the CI commands, then check the preview. Run database checks only against a disposable staging project. Apply additive migrations there first. Run `npm run verify:rls` and `npm run verify:app` with staging credentials before production. Review changes to dependency versions and the lockfile together. If a release fails, promote the last working deployment and retain user data. Never undo a migration that has received user writes without a verified backup.

## Original workspace preview

![Engineering overview using sample data](overview.png)

[Mobile layout](mobile.png)
