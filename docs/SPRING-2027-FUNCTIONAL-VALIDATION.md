# Spring 2027 final functional validation

> Historical phase report. The Product Owner subsequently accepted functionality and revised retention to one current approved semester. [Final acceptance and release runbook](SPRING-2027-RELEASE.md) supersedes this report’s retention, separate-publication, migration-history, blockers, rollback and effort recommendations. Earlier test/browser evidence remains applicable.

Status: local validation only, on development/spring-2027-campus-expansion. Production deployments, schema, data, publication/default settings and infrastructure remain unchanged. No commit, push or merge occurred.

## Method and scope

The existing preview reads data/FSCJ_Spring_2027_Class_Schedule.xlsx locally, with database credentials cleared and schedule writes disabled. Fall remains the default term; choose Spring 2027 (local preview) to inspect Spring. No interface redesign was performed.

Independent expected records were calculated directly from the XLSX ZIP/XML with Python's standard library, without the application's SheetJS normalizer or filter functions. scripts/read-schedule-xml.py makes that independent source reader reproducible. Expected day membership comes from the raw Class_Mtg characters; A Session includes raw 1/A/A7/A12 codes. Explicit ONLINE location/facility values are excluded; no hybrid classification is inferred.

The new components/dashboard-output.test.tsx uses this independent source reader. For each scenario it compares the displayed cards, the DOM supplied when the Print button invokes window.print, and the actual CSV Blob produced by the Export CSV button. Comparisons include record multiplicity, class number, meeting pattern, instructor, start/end time, room, course and title. Separate per-filter cases exercise session, day, start time, instructor, course, room and text search. A second term in the dataset verifies that Spring selection excludes Fall.

## Results

Every row below matched the independent expected count in displayed records, automated print output and CSV data rows (excluding the CSV header):

| Scenario | Expected / display / print / CSV |
| --- | ---: |
| All Campuses | 1618 |
| Deerwood | 191 |
| Kent | 221 |
| Cecil | 70 |
| Downtown | 251 |
| Nassau | 76 |
| North | 456 |
| South | 353 |
| Deerwood, Monday | 48 |
| Kent, A Session, Tuesday | 58 |
| All Campuses, Monday | 469 |
| Kent, A Session, Tuesday, 7:00 AM, Ryan Sessions, BSC 2010C, C505E02140, search 3429 | 1 |
| Combined filters with search __fscj_no_matching_record__ | 0 |

Both day-card and start-time-chart selections were exercised as controls affecting the results. All-filter and zero-result cases retained campus and academic-term context in print output.

## Actual browser output checks

- Browser downloads were read back with Python's CSV parser. All 13 fields and record multiplicities matched the independent source for All Campuses 1618, Deerwood Monday 48, Kent A Session Tuesday 58, All Campuses Monday 469, the all-filter one-record case, and the zero-record case.
- Chrome's actual print previews contained exactly 48, 58, 469, 1 and 0 class records for the filtered cases. The Monday preview was allowed to finish loading all 53 pages before counting; an earlier partially loaded accessibility snapshot was not used as the result.
- The 1618-record Chrome preview identified Spring, All Campuses and 1618 records. Automated print-DOM comparison covers every one of those records; the native accessibility snapshot caps the number of exposed preview pages, so it was not used to claim a full native count of that 180-page report.
- No paper was printed and no files were sent to a physical printer.

## Demonstrated correction

The existing print and export actions already consumed the same filtered results used by the card list. That path was preserved. The print header previously showed filter values without names, making e.g. a course filter and identical text search ambiguous. It now labels Text search, Session, Day, Start time, Instructor, Course and Room explicitly. The selected term, campus and matching record count remain in the report heading. This is the only application-code correction in this validation phase.

CSV serialization, quoting, headers, order and column meanings are unchanged:

Campus, Start, End, Days, Course, Title, Class Number, Instructor, Room, Facility, Session, Start Date, End Date.

## Automated checks

85 tests passed across 10 files, including the 20 new independent-source/output cases. Lint and TypeScript passed. A database-free production build was run. Existing Vite CJS/baseline-data age notices are unchanged. The source workbook remains ignored and untracked. No dependency, database migration or import-function changes were made in this phase.

## Production recommendation

The local application passes functional validation. Production promotion should wait for the following operational gates. Environment observations below come from the earlier authorized read-only review; this local validation did not recheck Production or account billing.

### Remaining database and environment gates

1. Complete an isolated **Supabase API** rehearsal, not only plain PostgreSQL. The earlier disposable PostgreSQL rehearsal passed atomic rollback, permissions, stale publication checks and full Spring import; it does not verify hosted PostgREST exposure, environment configuration or deployed API behavior. No persistent Development Supabase database has been established by this work.
2. Reconcile the four live migration versions (initial_schema, grant_server_role_access, restrict_public_data_api_grants, harden_import_tables_and_indexes) with the repository's consolidated baseline. Obtain a full schema/grant/policy/function comparison, preserve the live history as evidence, and prepare aligned migration files. Do not replay the consolidated initial schema against existing tables or blindly repair tracking records. Migration-history changes require explicit authorization. Supabase explains that history repair changes tracking only, not schema: [migration history guidance](https://supabase.com/docs/guides/deployment/database-migrations#diagnosing-and-fixing-sync-errors).
3. Verify the required schemas, table privileges and RPC execution through REST using the server role. Earlier Dashboard UI reported 0 of 4 tables exposed; that requires investigation, not a blanket exposure change. Keep RLS enabled, published-only public reads where intended, private import/audit tables, and no anonymous/authenticated write or replacement/publication execution. Keep the secret key server-only. Grants and RLS govern different access layers: [Data API security](https://supabase.com/docs/guides/api/securing-your-api#grants-and-rls).
4. Apply/test only the prepared atomic-replacement migration in isolation first. Confirm the 1000-row API cap is handled by pagination and that unpublished Spring records never displace Fall results.
5. Verify separate Preview/Development connection settings before any hosted test import. Local/Preview connections to the known Production reference are blocked by the implementation. Production writes remain opt-in through SCHEDULE_WRITES_ENABLED; enabling it is a separately authorized configuration action.

### Backup and rollback preparation

Before any authorized Production change, capture a fresh logical backup and the schema/permissions/functions/migration history needed to restore the four application tables. Record term publication/default flags, row counts, latest import IDs, source-workbook identity and the currently served deployment/commit. Keep backups and any credentials outside Git. Confirm an available provider restore point and perform a restore rehearsal in isolation. No new backup was captured in this phase. [Supabase backup and restore documentation](https://supabase.com/docs/guides/platform/backups) describes logical dumps and provider restores; whole-project restores cause downtime and should be the last resort.

For a failed atomic import, verify the audit/receipt and prior rows before retrying; SQL failure rolls back the transaction, while a lost network acknowledgement can leave commit status uncertain. For bad published Spring data, disable further imports, unpublish Spring and retain/restore Fall as the approved default while keeping the new reader deployed. For code failure, use a tested rollback artifact retaining the paginated, published-only reader, or restore the pre-import database before returning to the old reader.

**Do not roll back blindly to the original build while Spring rows remain in the database.** That build queries all schedule rows, sorts by start time, receives at most one API page, and only then removes unpublished terms. Even unpublished Spring rows can consume its response limit and truncate Fall. The new reader must be live before Spring is imported.

### Safe release sequence, after explicit authorization

1. Finish migration-history/API reconciliation and the isolated end-to-end rehearsal. Obtain Product Owner acceptance of that environment.
2. Prepare/test the backup and coupled application/data rollback plan. Freeze administrator imports during the release window.
3. With explicit authorization, apply only the reviewed additive migration and deploy the approved application with schedule writes disabled. Verify the known Fall 203 public records and existing filters/print/CSV.
4. Only after the paginated reader is confirmed live, obtain authorization to enable writes and import Spring **unpublished**. Compare all 1618 records, 1407 class numbers, campus totals, 93 TBA rooms, 36 instructor warnings, and the unchanged Fall source/public counts. Retain the receipt for the current completed import and confirm public pages still show only published terms.
5. Obtain explicit publication approval, publish that exact import, select Spring on the public dashboard and repeat campus/filter/print/CSV checks. Leave the default term unchanged until its separate approval; then change/verify default flags in one controlled operation.
6. Disable schedule writes again when the release operations are complete, monitor actual term/campus counts, and record the accepted deployment/migration/import evidence. HTTP 200 alone is insufficient because the application can fall back to bundled Fall data after a read failure.

### Effort and costs

Planning estimate: approximately 1–2 focused engineering days after access and approvals are available, covering history/API reconciliation, an isolated API rehearsal, backup/restore rehearsal and a supervised release. This is an estimate, not a verified execution time; additional schema drift or access issues can extend it. No further feature redesign or dependency upgrade is indicated by this validation.

No new Production application or database is required by the design. An isolated local Supabase stack can support the remaining API rehearsal without hosted compute charges. A remotely accessible Development URL would need an isolated hosted database/branch and confirmed plan/quota; hosted branches are billable according to [Supabase branching usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching). Current capacity, subscription allowances and backup/PITR entitlements must be checked before approving costs. No paid infrastructure was created or enabled.

The local preview remains available at http://127.0.0.1:3100/. Select Spring 2027 (local preview) under Term.
