# FSCJ Class Dashboard

A responsive public schedule dashboard and single-administrator import workflow for FSCJ campuses and centers. This project is intentionally independent from FSCJ-Welcome / Signup Crew.

## Current capabilities

- Production serves Spring 2027: 1,618 schedule records across seven campuses, with 1,407 distinct class numbers. The Fall JSON remains only as a database-free local demo; historical Fall meeting rows have been replaced in Production.
- Instant universal search plus combinable term, session, weekday, start-time, instructor, course, and room filters.
- Weekday summary cards, start-time activity chart, chronological class cards, and instructor/room drill-downs.
- Filter-aware print layout and CSV export.
- Password-protected Excel import, warning review, representative-record preview, approved atomic replacement and activation.
- One current approved semester, retaining import audit metadata and recovery backups.
- Responsive, keyboard-accessible desktop, tablet, and mobile layouts.

## Architecture

- Next.js 16 App Router, React 19, and TypeScript.
- A bundled normalized JSON snapshot provides a database-free Fall 2026 demo. Configured database failures show an unavailable state.
- Supabase Postgres is the durable store for academic terms, imports, classes, and import warnings.
- Public pages read only published terms. Admin writes occur only in server route handlers with a secret key.
- Row Level Security is enabled on every public-schema table. Only published terms/classes are granted public `SELECT`; no public writes are granted.

## Local development

```bash
npm install
npm run seed:generate
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Without Supabase variables, the public dashboard uses `data/fall-2026.json`. Admin upload preview still works, but publish requires Supabase configuration.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL of the dedicated Deerwood Supabase project. |
| `SUPABASE_SECRET_KEY` | Server-only secret key; never expose it in browser code. |
| `ADMIN_PASSWORD` | Password for the single Version 1 administrator. |
| `AUTH_SECRET` | Long random value used to sign the eight-hour admin cookie. |

## Excel import behavior

The importer reads the first worksheet and validates the expected FSCJ column names. It preserves raw fields and normalizes:

- `G701F16050` → `F1605`; `G701D14020` → `D1402`.
- `M`, `T`, `W`, `R`, `F`, `S`, and combined patterns such as `MW`, `TR`, `WF` into explicit weekday arrays.
- Session `1` and `A`-prefixed codes into `A Session`, `B`-prefixed codes into `B Session`, and `C`-prefixed codes into `C Session`, while retaining the original code.
- Source strings such as `08.00.am` into sortable minutes and `8:00 AM` display values.
- Excel serial dates into ISO dates.

Malformed but usable rows are retained with warnings. The Fall workbook has three warnings: two missing instructors and one missing room. `ONLINE` is treated as a recognized location, preserved during import, and excluded only from the public on-campus dashboard dataset.

Regenerate the bundled dataset from the workbook in the parent folder:

```bash
npm run seed:generate
```

## Database and deployment

See [the release runbook](docs/SPRING-2027-RELEASE.md) for the four reconciled baseline versions and the single pending RPC migration. Do not replay the baseline or modify live migration history. Production changes require explicit authorization.

## Verification

```bash
npm test
npm run lint
npm run build
```

Tests cover room cleanup, day expansion, time normalization and ordering, combined filters, and universal search.

## Spring 2027 campus development

See [the Development handoff](docs/SPRING-2027-DEVELOPMENT.md) for environment evidence, database protection, test commands, and Product Owner review steps.

The public interface supports seven campuses and All Campuses, with URL/saved-preference/Deerwood precedence. Clear filters preserves campus and academic term. Counts represent schedule records, including multiple meetings and instructor-associated rows.

The local Spring workbook is ignored by Git. Do not add it with `git add -f`.

For a database-free local preview:

```bash
LOCAL_SPRING_PREVIEW=true SCHEDULE_WRITES_ENABLED=false npm run dev
```

Select Spring 2027 (local preview) in the Term filter. Fall remains the default. This mode is unavailable in production builds and on Vercel.

Imports parse the workbook on the server and require explicit approval. One `replace_schedule` transaction replaces current meeting records, retains audit metadata, and activates the selected semester as the only published/default term. Failures restore the previous state. See [accepted policy and release checklist](docs/SPRING-2027-RELEASE.md).

`SCHEDULE_WRITES_ENABLED` defaults to disabled. Development/Preview connections to the known Production database are rejected. Other remote Development databases require an explicitly configured `DEVELOPMENT_SUPABASE_PROJECT_REF`; localhost is supported. No production settings have been changed.

Run `DEERWOOD_POSTGREST_BIN=/absolute/path/to/postgrest npm run test:db` for real PostgreSQL/PostgREST replacement, activation, pagination and backup/restore tests. It uses PostgreSQL 17 from Postgres.app by default, or a local binary directory supplied through `DEERWOOD_POSTGRES_BIN`. It creates and removes a disposable socket-only cluster and never uses Supabase credentials. The local workbook must be present for this rehearsal. Ordinary unit tests use synthetic workbooks; the additional real-workbook validation test is explicitly skipped if the ignored source is absent.

## Release security dependencies

The Spring release uses pinned security updates for the existing framework, React and test tools. SheetJS 0.20.3 is installed from the vendor's official versioned tarball because the npm registry release is stale; package-lock.json pins its integrity. Use `npm ci` for reproducible installation. See the release runbook for validation evidence.

## Current Production release

Spring 2027 is active at https://deerwood-class-dashboard.vercel.app/ . For future schedule changes, sign into `/admin`, upload and validate the complete workbook, review campus totals/warnings, then approve **Replace & activate schedule**. Keep the prior approved workbook and recovery backups. Same-semester corrections replace records rather than append; campus preferences survive the update. See the [completed release and recovery runbook](docs/SPRING-2027-RELEASE.md).

## Facility and room display mapping

See [facility/room mapping](docs/FACILITY-ROOM-MAPPING.md) for the reviewed campus prefixes, suffix and padding rules, exceptions, validation status and future-template requirements. `normalizeRoom` in `lib/normalize.ts` is the shared translator. Existing schedules receive readable rooms at the public-data read boundary, so no reimport, schema change or Production data update is required; raw facility identifiers and campus/room identities remain intact. This mapping standard is live in Production; the linked document records release verification and individual-campus confirmation remains ongoing.
