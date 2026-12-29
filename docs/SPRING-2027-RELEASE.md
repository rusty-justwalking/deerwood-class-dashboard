# Spring 2027 acceptance and release runbook

Status: **Production release authorized and resumed after security remediation**. Backup verification passed, RPC migration is applied, and final dependency audit/tests/build passed. Deployment and Spring activation are in progress. This document supersedes retention, separate-publication, migration-history and readiness recommendations in the earlier Development and Functional Validation reports. Those reports retain the evidence from their respective phases.

## Product acceptance and policy

The Product Owner accepts campus selection/persistence/URLs, filters, branding, workbook compatibility, filtered print/CSV, empty states and desktop/mobile design. Functional scope is frozen. No new dependencies or redesign are required.

The approved retention policy is **one current approved semester**. A new semester replaces the prior schedule; a same-semester update replaces rather than appends. Preserve term/import/warning audit metadata, backups and campus preferences. Historical meeting rows are not retained in the active database after successful replacement. Pagination remains required. Fall 2026 must remain intact until an approved Spring transaction succeeds.

Upload → validate the whole workbook → review totals and warnings → approve → atomically replace and activate. The final administrator action performs replacement, publication and default selection together. There is no intermediate unpublished import or separate publication request. A failed transaction changes nothing. This policy supersedes earlier requests to preserve Fall meeting rows after activation.

## Verified environment and remaining limits

Read-only verification during release preparation identified:

- Checkout: `/Users/normangardner/Documents/GitHub/deerwood-class-dashboard`; remote `rusty-justwalking/deerwood-class-dashboard`; branch `development/spring-2027-campus-expansion`; base commit `63b0ab36413e91a5b64dc022952656e54831d35d`.
- Vercel `deerwood-class-dashboard`, Production READY deployment `dpl_951j6uTTpWNqL2uFJh6mZLTPTr9J`, same repository/main base commit.
- Supabase `mwjppmmhsddaixqkoyxc`, named Deerwood Class Dashboard, main / Production. No isolated hosted Development database was identified. Preview is not proven isolated and must not be used for test imports into this project.
- Live Fall 2026: 204 stored records, published/default; 203 public records after the existing online exclusion. No Spring records or replacement RPC exists in Production.
- RLS enabled on all four application tables. `anon`/`authenticated` have SELECT on academic_terms/schedule_classes with published-only policies; no writes or private audit access. `service_role` has the required table privileges. API exposes public/extensions, max rows 1000. Dashboard exposure badges alone are not proof of permissions; catalog grants/policies were checked using a SELECT-only SQL query.
- Seven provider physical backups were listed for December 22–28, 2026; latest displayed December 28, 11:39:09 UTC. No Production backup was captured/restored by this work. Recheck freshness before release.
- Supabase connector denied access; authenticated Dashboard read-only inspection supplied the evidence. Local PostgreSQL/PostgREST integration is proven, but hosted RPC reachability after applying the approved migration still requires a release smoke test.

No Production records, schema, credentials, settings or deployments were modified. No commit, push or merge was performed.

## Migration reconciliation and exact database change

The old consolidated local `202608120001_initial_schema.sql` is replaced by the four actual live history versions, using their inspected SQL:

1. `20260812234854_initial_schema.sql`
2. `20260812234950_grant_server_role_access.sql`
3. `20260812235101_restrict_public_data_api_grants.sql`
4. `20260812235144_harden_import_tables_and_indexes.sql`

These are already applied in Production. **Do not replay them, reset the database or repair/delete live migration history.** Recheck the remote history and schema diff before release; stop on unexplained drift. Local replay of all four baselines plus the pending migration passed. This reconciliation does not claim that every unrelated database object has been exhaustively compared.

Only pending database change: `20261229014634_atomic_schedule_replacement.sql`. It creates `public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean)`, pins an empty search_path, uses SECURITY INVOKER, revokes PUBLIC/anon/authenticated execution and grants service_role execution. No new tables, columns, campus fields, indexes or exposure settings are required. Applying it alone changes no schedule data.

The RPC requires approval, uses a global transaction advisory lock, preserves audit metadata, replaces all meeting rows, activates exactly the target term/default and completes its audit record in one transaction. Errors roll back deletions, rows, warnings, audit and flags. Server parsing remains authoritative; browser-supplied normalized rows are not accepted. The server-only key never enters client code. Keep RLS and published-only public reads unchanged.

A configured database read failure now displays an unavailable state instead of resurrecting bundled Fall data. The bundled Fall demo remains available only when no database is configured; explicit local Spring preview remains unchanged.

## Completed isolated rehearsal

Disposable PostgreSQL 17 plus official PostgREST 14.18, private local Unix socket and loopback HTTP only; no Production credentials. Cluster, generated local API key and temporary backup are removed afterward.

- Baseline and new migration execution; approval gate and SQL privilege/RLS tests.
- Failures after deletion and during warning insertion restore exact pre-operation table contents and flags.
- Fall → Spring replacement removes old meeting rows only upon success, retains Fall audit metadata, makes Spring the sole published/default term.
- Same-term API replacement leaves 1618 records rather than appending.
- Actual API enforces 1000-row cap; application paginates to 1618 and verifies all seven campus totals.
- Anonymous replacement RPC denied; server-role replacement succeeds.
- Custom-format pg_dump restored into a separate disposable database; all four application tables matched exactly, including audits and warnings.

Reproduce with installed PostgreSQL 17 and a compatible official PostgREST binary (tools only, no application dependencies):

```sh
DEERWOOD_POSTGREST_BIN=/absolute/path/to/postgrest npm run test:db
```

Optional `DEERWOOD_POSTGRES_BIN` selects a PostgreSQL binary directory. The local ignored workbook is required. This is a local API rehearsal, not a claim that Production has been migrated or that its backup has been downloaded.

## Workbook and functional evidence

1618 schedule records, 1407 distinct class numbers, zero exact duplicates/rejections, 93 TBA rooms, 36 missing-instructor warnings (display Staff TBA).

| Campus | Records |
| --- | ---: |
| Cecil | 70 |
| Deerwood | 191 |
| Downtown | 251 |
| Kent | 221 |
| Nassau | 76 |
| North | 456 |
| South | 353 |

Independent source/XML comparisons still match display, print and CSV: Deerwood Monday 48; Kent A Session Tuesday 58; All Monday 469; combined zero-result case 0. Existing 13 CSV columns are unchanged. Campus preferences remain browser-side and survive schedule replacement. The workbook remains ignored/untracked.

87 tests pass in 11 files; lint, TypeScript and database-free production build pass. Two added tests prevent a configured database failure from serving historical Fall data. See the Functional Validation report for detailed output and browser evidence.

## Backup and rollback procedure

Before any authorized Production migration/import, freeze uploads and capture a fresh encrypted logical backup outside Git using securely supplied operator access. Use an external mode-600 PGPASSFILE or approved provider tooling; do not paste credentials into terminal arguments, reports or repository files. Include the four application tables, schema/functions/grants/policies and migration history. Record SHA-256, file size/time, workbook checksum, deployment/commit, term flags, record counts and latest import IDs. Retain the currently approved workbook and the incoming workbook securely outside Git. Verify a fresh provider restore point as an additional recovery layer.

Restore the logical backup into an isolated database with matching roles/extensions, compare table contents/counts/flags/audits and inspect grants/policies before permitting Production changes. Local backup mechanics have passed, but **the actual fresh Production backup and its restore verification remain release gates**. No credentials need to be provided in chat; configure approved operator access securely.

- SQL import failure: prior schedule remains intact; verify it before retrying.
- Network timeout: commit status is uncertain. Inspect active term, row totals and latest completed import before retrying. A repeat replaces instead of appends, but creates another audit record.
- Incorrect approved data: pause uploads, then with explicit authorization re-import the prior validated workbook through the same atomic operation or restore the verified database snapshot. Old rows cannot simply be unpublished back into existence after replacement.
- Code failure: keep a tested build with pagination. Never promote the original unpaginated reader while more than 1000 records remain. Restore old data first if an old application build must be used.
- Whole-project provider restore is a last resort with a maintenance window. It may revert migration history/functions too; reconcile app/migration versions afterward. Backups must be treated as confidential and stored outside Git.

## Shortest safe Production sequence — requires separate authorization

1. Reverify exact project/deployment/history/grants/row limit and current Fall counts; freeze uploads.
2. Capture the fresh backup and verify an isolated restore; record rollback evidence.
3. Apply **only** the reviewed pending RPC migration through the approved migration process; verify service-role execution and denied public execution. Do not invoke replacement yet.
4. Deploy the approved paginated application with writes disabled. Confirm Fall 203 public records, filters, print/CSV, admin authentication and no historical fallback on API errors.
5. After explicit authorization, enable the protected administrator write workflow in Production. Keep Development/Preview blocked from this database. This can remain enabled for future owner-operated updates; it does not require a developer toggle each semester.
6. Upload Spring, revalidate all 1618 rows and campus totals, inspect 36 warnings and representative records. Obtain the Product Owner's explicit approval of replacement **and activation/default change**, including deletion of old meeting rows.
7. Submit once: one transaction replaces Fall with Spring, retains audit history and selects Spring as published/default.
8. Verify stored/public 1618, distinct 1407, seven campus totals, Spring sole active/default, no old meeting rows, retained audit, filters, 48/58/469/0 output cases, CSV and print, URL/storage/reset and mobile smoke checks.
9. Record deployment, migration, completed import receipt, checksum, backup location and acceptance. Retain the prior recovery material under the agreed backup retention practice.

No separate staging import/publication/default-toggle steps are needed. Spring activation itself is not authorized by this preparation request.

## Owner administration after initial release

Open the authenticated Admin page, enter term metadata, upload, review full validation/campus counts/warnings, select the approval checkbox, then Replace & activate schedule. Verify the receipt and public totals. Repeat for corrections using the same semester slug. The typical workflow is designed for about five minutes, subject to workbook quality and review; elapsed time has not been established by an owner-operated Production trial. Missing instructors are warnings; invalid/duplicate required data blocks replacement. Keep the prior approved workbook for recovery. Failed imports leave the current schedule available.

## Remaining work, costs and authorization

No remaining local feature or database/API rehearsal blocker was demonstrated. Release gates are actual fresh Production backup/restore evidence, securely configured operator access, reviewable release commits/artifacts and explicit authorization. Hosted post-migration checks must confirm actual API connectivity; stop on unexpected schema/history drift or permission failure.

No new hosted database, branch, paid infrastructure, dependency or row-limit increase is necessary. Existing plan capacity and backup retention should be confirmed at release; local testing creates no hosted charges. Planning estimate: **2–4 focused engineering hours** once access, approval and backup facilities are ready, plus Product Owner review/backup transfer or maintenance time; unexpected drift may extend this.

Explicit approval is still needed for commits/push/merge and release artifact promotion, Production backup/operator operations, pending migration, deployment/configuration (including enabling writes), Spring import and combined replacement/publication/default activation (which deletes Fall meeting rows), and any Production rollback. No such action has been taken here.


## Authorized release attempt — blocked before Production changes

The Product Owner explicitly authorized the Production backup/restore check, commit/push/main merge, RPC migration, application deployment and required project-specific configuration, Spring replacement/activation/default change and final validation. This authorization supersedes earlier pending-approval statements in this preparation document; no redundant approval is required for those actions once safety gates pass.

The checkout, remote, branch and base commit were reverified against the approved project. The first Supabase connector project check for `mwjppmmhsddaixqkoyxc` returned: “You do not have permission to perform this action.” No direct database operator connection or database credential file was configured in this session. In accordance with the explicit stop-on-permission-failure requirement, the release stopped before backup, migration, commit/push/merge, deployment or data replacement. Current Production database/deployment state was not reverified by this blocked attempt.

Required intervention: reconnect/authorize the Supabase connector for the approved project and provide an approved secure operator connection capable of a fresh logical backup and isolated restore verification (or equivalent approved provider backup access). Configure credentials securely outside Git and chat. Do not weaken RLS, grants or other security controls. Then resume the existing authorized runbook from environment verification and the backup gate.

## Connector reauthorization and backup verification attempt

The Product Owner completed connector reauthorization after accepting its organization-wide access scope, with all work still restricted to Deerwood. Despite a browser “Missing OAuth callback data” message, project metadata, SQL reads and migration-history reads subsequently succeeded for `mwjppmmhsddaixqkoyxc`. The earlier connector-permission blocker is resolved.

Read-only checks reconfirmed the project identity, expected four migration versions, unchanged remote main/base SHA and original READY Production deployment. A consistent SQL snapshot captured the four application tables (204 schedule records, one term, two import audit records, six warnings) plus migration history at 2026-12-29 01:37:47 UTC. Application schema/security catalog metadata was also captured. This is an application-scoped export, not a whole-project Auth/Storage backup, and it does not require the missing database password.

The isolated verification did **not pass**: after correcting a macOS temporary socket path-length setup issue, comparison of restored `academic_terms` values against the captured snapshot reported a mismatch. The cause was not established in this attempt. Do not treat this export as a verified recovery backup. The release stopped at the backup/restore safety gate before any Production migration, deployment/configuration change or schedule replacement. No commit, push or merge occurred. Diagnose and resolve the isolated comparison before proceeding; do not bypass the failed gate.


## Restore discrepancy resolved; release resumed

Cause: local PostgreSQL rendered `timestamptz` values in the Mac's local timezone, while Production exported UTC offsets. Raw JSON string equality incorrectly reported a mismatch in created_at/updated_at. No row loss, changed instant or failed restoration was found. The verifier now compares timestamp instants explicitly and independently checks every typed column with bidirectional PostgreSQL EXCEPT ALL; neither direction may contain any difference. Every ID and all non-timestamp values remain exact comparisons.

All four application tables passed (204 records, two import entries, six warnings), including timestamp precision, identity values and sequence state. Columns, constraints, indexes, RLS, policies and public/server table grants matched the inspected live schema. Exact live migration SQL matched repository baselines. A custom-format pg_dump of this reconstructed application-scoped restore was restored a second time with exact table/migration-history equality. This is a complete backup of the application's affected data/schema/security/audit state, not a whole-project Auth/Storage backup. No unrelated schemas or projects were exported.

Recovery package: `/Users/normangardner/Documents/Deerwood-Release-Backups/2026-12-29-spring-2027/deerwood-pre-spring.tar.enc`; private recovery key stored separately under `/Users/normangardner/Library/Application Support/DeerwoodRelease/keys/`. Directory mode 700 and file mode 600. The encrypted package passed byte-for-byte decryption round-trip verification. Its manifest records SHA-256, size, source capture time and verification results. Do not commit these files or key material.

Production was rechecked against the verified snapshot before migration: all four tables were unchanged. RPC migration applied successfully through Supabase's migration API, which recorded actual version `20261229014634`; the local file was renamed to that version without changing SQL or repairing history. Direct catalog checks confirm SECURITY INVOKER, empty search_path, service_role-only execution and unchanged 204 records. All 87 tests, lint and TypeScript passed again.


## Release stopped before main merge: dependency-security gate

The tested release candidate was committed and pushed only to `development/spring-2027-campus-expansion` as `b144c61a8f2522d2425e9727f3cd9681001da11c`. GitHub then reported 88 default-branch alerts (11 critical, 29 high, 43 moderate, 5 low). This is the repository-wide GitHub summary, not a claim that all alerts are exploitable in this application.

A read-only `npm audit --omit=dev --json` of the release's unchanged dependencies reports seven vulnerable installed production package entries: one critical, five high and one moderate. Direct packages include Next.js 16.0.7 and xlsx 0.18.5. Next's aggregate critical rating includes configuration-dependent findings; this app has no next/image, use-server actions or use-cache directives. Nevertheless, the maintainer's App Router server-component denial-of-service advisory explicitly covers this installed release and public endpoints, making this a release-relevant safety issue: https://github.com/vercel/next.js/security/advisories/GHSA-mwv6-3258-q52c . No exploitation was attempted.

The installed Excel parser is also flagged for known prototype-pollution/ReDoS issues; its use is administrator-upload-only, so that exposure differs from the public Next.js endpoint. The current audit offers no npm-registry fix for xlsx. A supported vendor-distributed patch needs verification before selecting the smallest corrective dependency change. Do not run an automatic blanket audit fix or perform unrelated upgrades.

Product Owner decision needed: authorize narrowly scoped security updates to existing vulnerable dependencies and their necessary lockfile/tooling companions, followed by the full workbook/output/database regression suite and resumption of the existing release authorization. No security dependency changes have been made.

At this stop, a fresh read confirms Production still serves deployment `dpl_951j6uTTpWNqL2uFJh6mZLTPTr9J` / main commit `63b0ab36413e91a5b64dc022952656e54831d35d`; Fall 2026 remains published/default with 204 stored records. The only Production modification is the authorized, server-only RPC migration `20261229014634`, which changed no schedule rows. No main merge, Production deployment/configuration, Spring import or activation occurred. No paid infrastructure or unrelated project was accessed or changed. Backup verification is complete, not the remaining blocker.


## Authorized security remediation completed

The Product Owner approved narrowly scoped security updates. Existing packages are now pinned to Next.js/eslint-config-next 16.5.3, React/react-dom 19.2.9 and SheetJS 0.20.3 from its official versioned CDN (https://docs.sheetjs.com/docs/getting-started/installation/nodejs/). The lockfile records integrity. Vulnerable test/lint tools were patched to Vitest 4.1.12, jsdom 31.3.0, tsx 4.23.16 and ESLint 9.39.5, with compatible Node types 22.20.8; specifically flagged transitive packages were refreshed within permitted ranges. No new application library, feature, design or database change was introduced.

A temporary official npm 12.2.3 invocation resolved npm 10's local peer-tree resolver crash; the global installer was not changed and no peer/security validation was disabled. A subsequent ordinary npm 10 clean install (`npm ci`) passed without peer errors. Full `npm audit` reports zero known vulnerabilities, including development dependencies. Remaining notices are ESLint's maintenance-status notice and a future Vite config-loader compatibility warning; neither is a vulnerability finding or failed check.

Patched jsdom handles inline whitespace differently in accessible-name calculation. Five existing test cases needed selectors that accept the same labels with optional whitespace or the existing chart tooltip. Every record-identity, multiplicity, expected-count, print and CSV assertion remains in place. All 87 tests, lint, TypeScript and a database-free Next.js 16.5.3 production build passed after clean install. The PostgreSQL/PostgREST rehearsal was rerun against the final packages.
