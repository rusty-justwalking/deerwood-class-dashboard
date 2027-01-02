"""Audit the local Spring workbook against the independently reviewed room fixture.

This is verification tooling, not an import/translation implementation. The app's
only translation implementation is normalizeRoom in lib/normalize.ts.
"""
from pathlib import Path
import collections
import json
import re
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
workbook = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'data/FSCJ_Spring_2027_Class_Schedule.xlsx'
rows = json.loads(subprocess.check_output([sys.executable, str(root / 'scripts/read-schedule-xml.py'), str(workbook)], text=True))
expected = json.loads((root / 'lib/fixtures/spring-2027-room-mapping.json').read_text())
stats = collections.defaultdict(collections.Counter)
prefixes = collections.defaultdict(collections.Counter)
within = collections.defaultdict(set)
across = collections.defaultdict(set)
suffixes = collections.Counter()
unmapped = collections.Counter()
for row in rows:
    campus = row['Location'].strip()
    raw = row.get('Facil ID', '').strip()
    if raw not in expected:
        unmapped[raw] += 1
        continue
    display = expected[raw]
    # Baseline display is fixed by the previously accepted Deerwood-only rule.
    previous = raw[4:-1] if re.fullmatch(r'G701[A-Z]\d{4}0', raw) else raw
    stats[campus].update(records=1, encoded=int(raw != 'TBA'), tba=int(raw == 'TBA'), changed=int(display != previous))
    within[(campus, display)].add(raw)
    across[display].add((campus, raw))
    if raw != 'TBA':
        prefixes[campus][raw[:4]] += 1
        if raw[-1].isalpha():
            suffixes[raw] += 1
result = {
    'records': len(rows),
    'distinctClasses': len({row['Class Nbr'] for row in rows}),
    'rawFacilityValues': len({row.get('Facil ID', '').strip() for row in rows}),
    'campuses': {c: dict(s) for c, s in sorted(stats.items())},
    'prefixes': {c: dict(sorted(s.items())) for c, s in sorted(prefixes.items())},
    'suffixes': {raw: {'display': expected[raw], 'records': n} for raw, n in sorted(suffixes.items())},
    'withinCampusCollisions': [{'campus': c, 'display': d, 'raw': sorted(values)} for (c, d), values in sorted(within.items()) if len(values) > 1],
    'crossCampusRepeatedLabels': {d: sorted(values) for d, values in sorted(across.items()) if len({c for c, _ in values}) > 1},
    'unmappedFacilityValues': dict(unmapped),
}
print(json.dumps(result, indent=2))
if unmapped or result['withinCampusCollisions']:
    sys.exit(1)
