# Spring 2027 Development handoff

> Historical phase report. The Product Owner subsequently accepted functionality and revised retention to one current approved semester. [Final acceptance and release runbook](SPRING-2027-RELEASE.md) supersedes this report’s retention, separate-publication, migration-history, blockers, rollback and effort recommendations. Earlier test/browser evidence remains applicable.

Status: local implementation and tests; no commit, push, hosted migration, hosted import, publication, default-term change, or deployment.

## Environment verification

- Repository: rusty-justwalking/deerwood-class-dashboard.
- Base: main at 63b0ab36413e91a5b64dc022952656e54831d35d.
- Working branch: development/spring-2027-campus-expansion.
- Expected Vercel project: deerwood-class-dashboard; production hostname was verified during discovery against the base commit.
- Supabase reference mwjppmmhsddaixqkoyxc was verified through the signed-in Dashboard as **Deerwood Class Dashboard**, Healthy, main / Production.
- The connector denied permission to inspect the project. Browser read-only access was available instead.
- Live schema visualizer shows the four expected tables and matching column names/types. Live history contains initial_schema, grant_server_role_access, restrict_public_data_api_grants, and harden_import_tables_and_indexes. The local initial migration consolidates these concerns. The hardening migration's displayed SQL matches the corresponding local indexes/private-import policies. Full catalog equivalence of every constraint/grant was not established through the connector.
- Data API Settings: Max rows = 1000. The Dashboard also displayed 0 of 4 tables exposed; Data API grants/exposure must be verified in an isolated hosted environment before promotion. No exposure settings were changed.
- Project overview reports no branches. An independently hosted Development database was not identified. Vercel's shared Preview/Production URL and credential entries do not establish isolation.

## Implemented behavior

- Seven campus values map directly to location_raw; no new campus column.
- First visit defaults to Deerwood. Valid campus URL wins over saved preference, then Deerwood. All Campuses is `?campus=all`.
- Preference persists in localStorage; blocked storage does not prevent URL selection. Browser history updates are observed.
- Campus scopes results, day/time charts, available filter choices, cards, print, CSV and room drill-downs. Room keys include campus and raw facility. Clear filters preserves term/campus. Changing campus clears ordinary filters while preserving term.
- Counts are labeled schedule records. Multiple meetings and rows for different instructors remain separate.
- Deerwood's room cleanup remains unchanged. Other facility identifiers remain complete. Literal TBA is valid. Missing instructor displays Staff TBA.
- Explicit ONLINE location/room records are excluded publicly per existing rules. No hybrid inference is introduced.
- Published schedule records are fetched in deterministic ID order with 500-record pages, exact-count reconciliation and duplicate detection. Publication/version changes during retrieval trigger the existing fallback rather than displaying a partial schedule.
- Both client preview and server import parse/validate the workbook. The server accepts the file, not client-supplied normalized rows. Missing campus/course/session/class number, bad dates/times/days/enrollment and exact normalized duplicates block import.
- Atomic replacement retains audit history, replaces only the selected term, and leaves it unpublished. Separate publication requires confirmation plus the receipt for the current completed import. Neither operation changes is_default for an existing term; new terms start non-default.

## Prepared migration

`supabase/migrations/20261229014634_atomic_schedule_replacement.sql` defines:

1. replace_schedule: one transaction for term lookup/create, import history, deletion, row insertion, warnings, completion and unpublication. Same-term replacements serialize through a transaction advisory lock. Errors roll back every step.
2. publish_schedule: locks the term and rejects stale/wrong import receipts. Never changes the default term.

Both functions are SECURITY INVOKER, pin search_path, revoke public/anon/authenticated execution and grant execution only to service_role. No migration has been applied to any hosted database. Supabase CLI was unavailable; the draft was prepared and executed only with installed local PostgreSQL 17.

## Production protection and isolation

- SCHEDULE_WRITES_ENABLED defaults to false. Nothing in Vercel was changed to enable it.
- Development/Preview connections to the known Production database are rejected before creating a client. Other remote targets require an explicitly configured DEVELOPMENT_SUPABASE_PROJECT_REF. Localhost is supported.
- Production connections must match the known Deerwood reference. This protects against accidental cross-project configuration.
- The local preview was started with Supabase URL/credential values cleared and all writes disabled.
- The database test creates a temporary socket-only PostgreSQL cluster under the OS temporary folder. It uses no hosted URL or credentials and removes the cluster after the run.
- Simplest persistent isolation: local Supabase/Postgres with separate local settings. A hosted Development project/branch and its costs need separate authorization. No paid infrastructure was created.

## Workbook results

The ignored source at data/FSCJ_Spring_2027_Class_Schedule.xlsx has one worksheet, All - Sessions, 1618 records, 1407 class numbers, zero exact duplicate rows, zero rejected records, 93 TBA rooms and 36 missing-instructor records. All source date/time/day patterns pass. After recognizing supported facilities and TBA, warnings fall from 1463 to the 36 missing-instructor warnings.

| Campus | Records | Distinct class numbers |
| --- | ---: | ---: |
| Cecil | 70 | 58 |
| Deerwood | 191 | 191 |
| Downtown | 251 | 249 |
| Kent | 221 | 204 |
| Nassau | 76 | 74 |
| North | 456 | 283 |
| South | 353 | 348 |
| Total | 1618 | 1407 |

No source rows explicitly identify online/hybrid modality. The file cannot prove completeness of online components or coverage of campuses not represented. Instructor-associated same-meeting rows are preserved.

## Validation

- npm test -- --cache=false: 61 tests passed (9 files), including existing Fall regressions, URL/storage selection, resets, combined filters, room identity, source workbook targets, pagination beyond 1000, write protection, import route and separate publication UI/API.
- npm run lint: passed.
- npx tsc --noEmit --incremental false: passed.
- Production build with database settings cleared and writes disabled: passed.
- npm run test:db: real PostgreSQL 17 rehearsal passed. Tests migration execution, public/server privileges, rollback after deletion, unchanged publication/audit after failure, successful replacement without append, stale publication rejection, historical term preservation, and a full Spring workbook load. The harness also checks all 204 Fall source records and its published/default state survive the Spring import.
- Browser: Spring Kent = 221, All Campuses = 1618, Deerwood = 191. Empty-state reset retained Spring and Deerwood. A fresh-page hydration regression was found and fixed; the browser then retained saved Kent without a URL parameter. No browser warning/error logs were observed. Desktop layout reviewed; dedicated mobile and physical-print testing remain Product Owner checks.
- git diff --check: passed; git check-ignore confirms the workbook is excluded.

Existing tooling emits Vite CJS and baseline-browser-mapping age notices. Dependencies were not upgraded.

## Product Owner testing

The local preview is at http://127.0.0.1:3100/. It remains database-free and read-only for schedule operations. If it needs restarting:

```sh
LOCAL_SPRING_PREVIEW=true SCHEDULE_WRITES_ENABLED=false npm run dev -- --hostname 127.0.0.1 --port 3100
```

1. Select Spring 2027 (local preview) in Term. Fall stays the initial default.
2. Check the campus totals above and All Campuses. Try session/day/time/course/instructor/search combinations.
3. Open a campus URL, change campus, reload, and close/reopen the browser. The campus persists; academic-term persistence across browser sessions is not part of this change.
4. Use both Clear filters buttons. Campus and selected term must remain.
5. Expand a record and try instructor/room drill-downs. Check campus labels and full non-Deerwood facilities, especially TBA.
6. Export CSV and inspect print preview. Check campus context and filtered records.
7. Check phone/tablet layout and keyboard navigation.

Admin preview can be reviewed locally after configuring local-only administrator authentication. Hosted import/publication testing is blocked until an isolated Supabase environment, the prepared migration, and API grants/exposure are approved and configured. No Production credentials are needed for visual review.

## Files changed

Application: components/dashboard.tsx, components/admin-importer.tsx, app/globals.css, app/api/admin/import/route.ts, new app/api/admin/publish/route.ts.

Libraries: lib/campus.ts, lib/use-campus.ts, lib/export.ts, lib/filter.ts, lib/normalize.ts, lib/workbook.ts, lib/import-validation.ts, lib/data.ts, lib/pagination.ts, lib/local-preview.ts, lib/supabase.ts, lib/schedule-write.ts, lib/write-protection.ts.

Tests: lib/campus.test.ts, lib/workbook.test.ts, lib/pagination.test.ts, lib/write-protection.test.ts, components/dashboard.test.tsx, components/admin-importer.test.tsx, app/api/admin/import/route.test.ts, scripts/test-database.ts, supabase/tests/atomic_schedule.sql.

Configuration/docs: package.json (test:db script only), .env.example (new flags only), .gitignore, README.md, this handoff, prepared migration. No dependencies or lockfile changes. Existing Fall JSON is unchanged. The source workbook is ignored and untracked.

## Remaining gates

Hosted Development deployment, Supabase API integration, live-schema grant/constraint and migration-history reconciliation, Product Owner acceptance, and any Production migration/import/publication/default-term changes require the next authorization. Do not run a blanket migration push against Production: its four applied versions differ from the consolidated repository baseline, so history must be reconciled before promotion. No merge, commit, push, or deployment has occurred.


## Product Owner interface refinement

The visible application name is now FSCJ Class Dashboard (header, browser title/description, print heading, footer/hero wording and CSV filename). Infrastructure identifiers and campus names are unchanged.

The campus control now sits entirely in the light content area above Weekly Overview. The negative hero overlap is removed; the selector and overview share dashboard margins. The label uses the existing dark ink color, the native select has a 44px minimum height and a visible keyboard-focus outline, and the overview panel has an explicit class rather than relying on being the first child.

When the selected campus/term has no source records, both overview charts are omitted and the result area explains which campus/term lacks data. A filtered search with available source records retains a separate no-matches message and reset action. Fall 2026 contains only Deerwood records: 204 source rows and 203 public rows; Cecil's Fall zero is expected.

Validation for this refinement: 65 automated tests passed; lint, TypeScript and the database-free production build passed. Browser checks at 1280px desktop and 390px mobile confirmed selector alignment, no horizontal page overflow, a 44px control, new branding/title, both empty states, campus URL/saved-preference precedence, and campus/term reset preservation. All seven Spring campus counts and All Campuses 1618 were checked in the browser. No browser errors/warnings were observed. Infrastructure, database functions and import behavior were not changed in this refinement.

Readiness: Spring was imported only into the disposable PostgreSQL test cluster during the prior rehearsal; that cluster was deleted. It is not imported into a persistent Development Supabase database. All 1618 records remain available for visual Product Owner testing through the local workbook preview: choose Spring 2027 (local preview) under Term, then any campus or All Campuses. No additional database setup is needed for that visual review. Persistent Development integration still requires an approved isolated Supabase/local stack, the prepared migration, migration-history reconciliation where applicable, and API grant/exposure verification. No Production import/publication/default-term change has been performed.


## Final output validation

See [Spring functional validation and release recommendation](SPRING-2027-FUNCTIONAL-VALIDATION.md). The final phase verifies 85 automated tests, independent workbook-derived output identities, actual downloaded CSVs, and native print previews for the requested filtered cases. The only application correction adds explicit filter names to the print summary; CSV compatibility and the shared filtered-results path are preserved.
