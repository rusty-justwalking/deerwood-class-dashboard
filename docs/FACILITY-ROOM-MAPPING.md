# FSCJ facility and room mapping

Status: initial translation standard approved by the Product Owner following Pete Snell's review. Independently checked against the complete supplied Spring 2027 workbook. Individual-campus confirmation remains outstanding. The Product Owner accepted the implementation and authorized its application-only Production release. The mapping is now live in Production. No database/schema modification or schedule reimport was performed.

## One translation function, original identifiers retained

`normalizeRoom` in `lib/normalize.ts` is the single application implementation. It returns `{ raw, display, recognized }` and is used by future imports through `normalizeRow`. It is also applied at the shared `toPublicScheduleData` read boundary in `lib/public-schedule.ts`, so existing stored Spring records, the bundled local demo and local workbook previews receive the same readable formatting.

The existing `room_raw` value is the authoritative facility identifier. Import retains the established trimmed/uppercase identifier convention; no prefix, digit or suffix is removed from that raw identifier. Read-time formatting leaves the stored raw value and every other record field untouched. Only the returned `roomDisplay` changes. Term/campus selection, schedule identity, dates/times, instructors and counts are unaffected.

**No schema change, data backfill or schedule reimport is needed.** Existing database `room_display` values may remain in their earlier format until a future approved replacement import. The application derives current display values from `room_raw` on each read. Direct SQL consumers that use the stored display column must be aware of this; they are not updated by an application deployment. Future imports persist the same centralized translated display normally. Do not backfill or reimport merely to change presentation.

## Known facility prefixes

Only these 30 reviewed prefixes are eligible for translation. Counts are meeting records in the supplied workbook, excluding TBA.

| Workbook campus | Known prefix and record count |
| --- | --- |
| Downtown | A306 (105), A308 (22), A309 (1), A312 (123) |
| North | B201 (207), B203 (58), B207 (100) |
| Kent | C501 (18), C502 (72), C503 (67), C504 (2), C505 (62) |
| South | D101 (16), D102 (14), D103 (9), D104 (10), D105 (15), D107 (61), D118 (67), D121 (7), D124 (47), D132 (107) |
| Deerwood | G701 (191) |
| Nassau | F029 (53), F030 (21) |
| Cecil | H008 (19), H009 (2), H014 (17), H801 (31), H905 (1) |

These are facility-prefix observations, not authority to infer or rewrite a row's campus. Campus selection continues to use `location_raw`.

**A312 / ATC:** the example `A312T02030 → T203` is supported. The current workbook already has 123 A312 records assigned to **Downtown**, including three with this exact code. Preserve that source assignment. ATC is not added to the current campus selector or accepted Location list by this change.

## Translation rules

For a known prefix, recognize exactly:

`[four-character prefix][wing letter][four numeric room digits][padding zero OR one alphabetic suffix]`

For example `C502 | B | 0220 | 0` becomes `B220`, and `C502 | B | 0209 | A` becomes `B209A`.

1. Identify the four-character prefix against the reviewed allowlist.
2. Retain the following wing/building letter.
3. If the last slot is literally `0`, remove **only that padding slot**.
4. Remove leading zeros from the four-digit numeric room portion; do not remove internal or ending digits from that portion.
5. If the last slot is a letter, preserve it. All four preceding digits remain the numeric room portion, before removal of leading zeros only.
6. Return the complete raw code unchanged as the display if its prefix or shape is unreviewed, the last slot is a nonzero digit, or the numeric portion is all zeros. The function marks it unrecognized, allowing the existing import warning to explain that it was preserved.

There is no generic removal of every trailing zero. `G701G17200 → G1720`, `D132M31100 → M3110`, `B203D0300A → D300A` and `A306A3040H → A3040H` all retain meaningful numeric zeros.

## Product Owner acceptance examples

| Campus/reference | Original facility code | Expected room | Present in current workbook |
| --- | --- | --- | --- |
| Downtown | A306A20350 | A2035 | No; synthetic acceptance test |
| North | B203D03020 | D302 | No; synthetic acceptance test |
| Kent | C502B02200 | B220 | Yes |
| South | D107G03070 | G307 | Yes |
| Deerwood | G701F16090 | F1609 | Yes; display unchanged |
| Nassau | F029A02090 | A209 | Yes |
| Cecil | H801A02060 | A206 | Yes |
| ATC reference / source Downtown | A312T02030 | T203 | Yes; remains Downtown |

Actual workbook examples for the two synthetic cases: Downtown `A306A20110 → A2011`; North `B203D02020 → D202`.

## Alphabetic suffix review

The workbook contains **26 distinct alphabetic-suffix identifiers across 112 records**. Every suffix is retained; none is treated as padding.

| Prefix | Source room portions → readable rooms |
| --- | --- |
| A306 | A1001H → A1001H; A3017B → A3017B; A3040H/J/X/Z → A3040H/J/X/Z |
| A308 | C0106B/D/E/U → C106B/D/E/U |
| A312 | T0203A → T203A; T0205A → T205A; T0241A → T241A |
| B203 | D0300A/B/D → D300A/B/D |
| C502 | B0209A → B209A |
| C503 | C0122A → C122A |
| C505 | E0112F → E112F |
| D107 | G0301B/C/G/H → G301B/C/G/H |
| D132 | M3135A/B → M3135A/B |
| H905 | L1102B → L1102B |

Slash-separated entries above represent separate codes, not a slash in the identifier. Whether these suffixes name a subroom, lab bay or other local space still requires campus confirmation; the application does not invent that meaning.

## TBA, unknown codes and exceptions

- `TBA` remains `TBA`, recognized, with no missing-room warning. There are 93 records: North 91 and Nassau 2.
- Blank raw room remains blank and displays TBA, retaining the existing missing-room warning; the Spring workbook has no blanks.
- `ONLINE` keeps the existing display/exclusion behavior. The enhancement neither infers hybrid status nor changes online exclusion rules.
- Unknown prefix (`Z999A02030`), malformed length (`A306A2035`), nonzero final digit (`A306A20351`), all-zero numeric room (`A306A00000`), multiple-letter suffix or already-readable room text is preserved rather than guessed. Unrecognized imports remain usable with the existing warning.
- One-letter suffixes are the only suffix shape observed and approved here. A differently shaped future code needs evidence and a focused rule/test before translation.
- There are no unrecognized non-TBA facility shapes and no within-campus room-label collisions in the current workbook. No individual-code overrides are necessary at present.

## Collisions, search, drill-downs, printing and export

Room identity remains **campus + original raw facility identifier**, implemented by `roomKey` in `lib/campus.ts`. Do not key, merge or deduplicate records by translated room label alone.

There are 23 readable labels shared by different campuses, plus the TBA placeholder. For example Cecil/Nassau both have A206; Downtown/South both have T203. These are intentionally separate room options/drill-downs. The All Campuses text search may correctly find both campuses; choosing a specific campus/raw-room option narrows to that exact identity.

Text search indexes both translated display and raw identifier. Dropdowns, cards, room drill-down labels and print use the same returned display. CSV retains its 13-column contract: **Room** becomes readable, while **Facility** retains the full original identifier. Both print and CSV continue using the currently filtered records.

## Complete Spring workbook audit

| Campus | Records preserved | Encoded rooms formatted | Newly shortened displays | TBA |
| --- | ---: | ---: | ---: | ---: |
| Cecil | 70 | 70 | 70 | 0 |
| Deerwood | 191 | 191 | 0 | 0 |
| Downtown | 251 | 251 | 251 | 0 |
| Kent | 221 | 221 | 221 | 0 |
| Nassau | 76 | 74 | 74 | 2 |
| North | 456 | 365 | 365 | 91 |
| South | 353 | 353 | 353 | 0 |
| Total | 1618 | 1525 | 1334 | 93 |

All 299 unique source values (298 encoded identifiers plus TBA) are covered by the independently reviewed fixture `lib/fixtures/spring-2027-room-mapping.json`. This fixture is a test oracle, never imported into application runtime code. It contains only facility/display pairs, not the source workbook, class records or instructor data.

Reproduce the independent source-cell/fixture audit with:

```sh
python3 scripts/audit-facility-rooms.py
```

The audit uses the XLSX ZIP/XML reader rather than the application's SheetJS/parser or translation function, reports every prefix/suffix, within-campus collisions and shared cross-campus labels, and fails if a code is missing from the reviewed fixture. The workbook stays ignored by Git.

## Adding or correcting a rule

1. Obtain representative original facility identifiers and confirmed readable rooms from the relevant campus. Confirm which numeric zeros are padding and what any suffix means.
2. Check all affected source records for collisions, including collisions between different facilities at the same campus. Retain raw identifiers and source campus assignments.
3. Make the smallest change in `normalizeRoom` (or its adjacent prefix allowlist), with explicit exception handling only if evidence requires it. Do not scatter replacements into cards, filters or exports.
4. Add fixed expected examples, unknown-code guards and suffix tests. Update the audited fixture only with independently confirmed expectations, then rerun the complete source/output and read-time compatibility tests.
5. Update this document with evidence, scope, validation status and any exceptions. Campus confirmation does not by itself authorize a Production change; obtain the Product Owner's review before deployment.

## Future import template and AI conversion prompt

The future spreadsheet template must retain the **original FSCJ identifier** in `Facil ID` (for example `C502B02200`, not `B220`), along with the source `Location`. Allow literal TBA for an unassigned room. Conversion tools/AI should copy identifiers without translating, reconstructing missing codes, guessing campuses or dropping suffixes. The application owns presentation translation through `normalizeRoom`. Reference this document in the future data dictionary and reusable conversion prompt; creating those additional resources is outside this enhancement.

## Local verification and Product Owner review

Implementation is isolated on local branch `development/campus-room-translation`, based on accepted release `15e3f23f5795d89f36498169684301962540f6e9`, in `/private/tmp/deerwood-room-translation`. The original checkout's untracked duplicate files and existing local changes were preserved. There was no commit, push, main merge, deployment, hosted database access or Production data/schema change for this enhancement. No dependency or lockfile changes were made.

Validation completed:

- 114 tests across 13 files passed, including all eight supplied examples, all 299 audited facility values, suffix/unknown/TBA guards, full source/output comparisons and read-time preservation.
- Lint, TypeScript and a production build passed using the existing supported Node 22.23.3 runtime. The host's default Node 24.14 is below the installed jsdom test engine requirement, so test commands used the already-installed Node 22 runtime; packages were not upgraded.
- Disposable PostgreSQL/PostgREST rehearsal passed: pagination retrieved all 1618 records; atomic import failure recovery remained intact; legacy non-Deerwood stored displays were deliberately seeded in isolation, and the actual application reader returned all translated values while every stored record/raw identifier/audit row remained unchanged.
- Browser campus totals matched all seven campuses and All Campuses 1618. Kent searches for B220 and C502B02200 both returned the same six records. Cecil/Nassau A206 options stayed distinct (7 and 11 records); the Nassau room drill-down excluded other campuses.
- Actual six-record and complete 1618-record CSV downloads matched the independent ZIP/XML source across all 13 columns and record multiplicity. Room was translated; Facility remained original. Print context used the translated room filter, and automated print-DOM comparisons matched source records for all existing campus/filter scenarios. Native physical printing was not used for this enhancement.
- Browser error log was empty. The existing Vite future-config-loader notice and ESLint maintenance notice remain unchanged.

Review at **http://127.0.0.1:3101/?campus=kent**. Click **Filters**, select **Spring 2027 (local preview)** in Term, then choose any campus. Try B220 or C502B02200 in Kent, D300A in North, G301B in South, and the room dropdown/drill-downs. Select All Campuses to compare identical labels such as A206 across campuses; text search remains a substring search and can also match longer labels (for example A2064). Clear filters retains campus and term. Export CSV and compare Room against Facility. The local preview remains database-free, has schedule writes disabled and retains its existing Fall demo default after a fresh reload; choose Spring again when needed.

Restart, if needed, from the isolated worktree with a supported Node runtime:

```sh
cd /private/tmp/deerwood-room-translation
nvm use 22.23.3
NEXT_PUBLIC_SUPABASE_URL= SUPABASE_SECRET_KEY= SCHEDULE_WRITES_ENABLED=false LOCAL_SPRING_PREVIEW=true npm run dev -- --hostname 127.0.0.1 --port 3101
```

The Product Owner completed local review and authorized Production promotion. Individual campuses still need to confirm the initial display standard, particularly suffix interpretation and A312/ATC naming; current source campus assignments remain unchanged meanwhile.

## Approved Production release scope

The Product Owner accepted the room display enhancement and explicitly authorized committing, merging and deploying it. The approved feature includes the centralized translator, read-time application to existing records, future-import compatibility, all reviewed suffix/TBA/unknown-code handling, campus/raw facility room identity and consistent search/filter/drill-down/print/CSV display. This mapping document and its README reference are included in the release.

Release preflight reconfirmed `rusty-justwalking/deerwood-class-dashboard`, Vercel `deerwood-class-dashboard` and Supabase `mwjppmmhsddaixqkoyxc`. Production has 1618 Spring records and 1407 distinct class numbers, with all seven expected campus totals and Spring as the published/default term. Before/after application-table fingerprints are used to confirm that this application-only release leaves stored schedules, term flags, import history and warnings untouched. No migration, backfill, import, credential/configuration change or paid infrastructure is required.

The previously accepted Spring deployment (`15e3f23`, `dpl_4TTJKLoFUALnXnwjFvJaGZD8MEbJ`) is a paginated-reader rollback candidate if needed; do not revert to the original pre-pagination application.

## Completed Production release

Application commit: `068447b5ee196609e9177357e54707a187713590`. Vercel deployment `dpl_6fTnU3t9zeoQSBcZxEVNAt7H5M2m` reached READY and was assigned to https://deerwood-class-dashboard.vercel.app/ . The approved feature branch was fast-forward merged into main; infrastructure identifiers and configuration were unchanged.

Validation completed:

- All 114 automated tests across 13 files passed, along with lint, TypeScript and the Production build. The disposable PostgreSQL/PostgREST rehearsal passed, including pagination, atomic replacement/recovery and legacy stored-room read compatibility.
- The live browser showed all seven expected campus totals and 1618 All Campuses cards. Kent `B220` and raw `C502B02200` searches each returned the same six records with readable B220 labels.
- An actual Production All Campuses CSV download contained 1618 data rows. All 13 columns and record multiplicities matched the independent source-workbook XML reader plus the audited mapping fixture. The Facility column retained original identifiers; the Room column used readable rooms. The print report identified Spring 2027, All Campuses, 1618 records and no active ordinary filters; automated print tests cover filtered identities and room labels.
- Before/after comparisons of every row in academic_terms, schedule_classes, schedule_imports and import_warnings were identical. Production remains at 1618 schedule records and 1407 distinct classes; Spring 2027 remains published/default. No schedule records, raw facility identifiers or audit entries were modified.
- The mapping covers 1525 encoded-room records and preserves 93 TBA records. Of the encoded rooms, 1334 displays are newly shortened and all 191 Deerwood displays remain unchanged. Alphabetic suffixes and campus-specific room identities remain intact.
- Browser error logs were empty. The scoped Vercel error/fatal runtime query for the release deployment returned no entries during the verification window.

This is an application-only presentation release. If an application rollback becomes necessary, use the previous paginated application commit `15e3f23f5795d89f36498169684301962540f6e9`; do not roll back to an unpaginated reader. No database restoration is needed to reverse this room-display change. Individual-campus confirmation remains outstanding; corrections should follow the rule/test procedure above.
