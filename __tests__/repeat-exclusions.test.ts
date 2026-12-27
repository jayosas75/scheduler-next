// Which days of a repeating event show up, once some are skipped or the series moves.
// Pinned to a time zone with clock changes, since that is where day matching goes wrong.
process.env.TZ = 'America/Los_Angeles';

import { expandRecurringEvent, parseInstanceId, updateExclusions, type RecurringEvent } from '../src/lib/recurrence-utils';

console.log('🧪 Running Repeat Exclusion Tests...\n');

let passed = 0;
let failed = 0;
function assertEqual(actual: unknown, expected: unknown, message: string) {
    if (JSON.stringify(actual) === JSON.stringify(expected)) { console.log(`✅ PASS: ${message}`); passed++; }
    else { console.error(`❌ FAIL: ${message}\n   expected ${JSON.stringify(expected)}\n   got      ${JSON.stringify(actual)}`); failed++; }
}

const series = (start: Date, extra: Partial<RecurringEvent> = {}): RecurringEvent => ({
    id: 'series', title: 'Gym', start, end: new Date(start.getTime() + 3_600_000),
    allDay: false, category: 'health', deleted: false, recurrenceRule: 'daily', ...extra,
});
/** Local month/day of each visible occurrence. */
const days = (event: RecurringEvent, from: Date, to: Date) =>
    expandRecurringEvent(event, from, to).map(e => `${new Date(e.start).getMonth() + 1}/${new Date(e.start).getDate()}`);
const at = (month: number, day: number, hour: number) => new Date(2026, month - 1, day, hour);

// --- Skipping a day ---
const gym = series(at(1, 5, 9));
const skipped = { ...gym, ...updateExclusions(gym, { skip: at(1, 7, 9).toISOString() }) };
assertEqual(days(skipped, at(1, 5, 0), at(1, 10, 0)), ['1/5', '1/6', '1/8', '1/9'], 'Skips only the chosen day');
const twice = updateExclusions(skipped, { skip: at(1, 7, 9).toISOString() });
assertEqual(twice.excludedDates, skipped.excludedDates, 'Skipping the same day twice stores it once');

// 4 PM is midnight UTC in winter and 11 PM UTC in summer, so the days on either side
// of the change share a UTC date. Skipping one used to hide both.
const evening = series(at(3, 5, 16));
const overChange = { ...evening, ...updateExclusions(evening, { skip: at(3, 7, 16).toISOString() }) };
assertEqual(days(overChange, at(3, 6, 0), at(3, 11, 0)), ['3/6', '3/8', '3/9', '3/10'], 'Skipping the day before a clock change leaves the next day alone');

// --- Days skipped by older versions ---
const old = series(at(1, 5, 9), { description: 'Segments: Gym EXCLUDE:2026-01-06,2026-01-08' });
assertEqual(days(old, at(1, 5, 0), at(1, 10, 0)), ['1/5', '1/7', '1/9'], 'Old description entries still count');
const migrated = updateExclusions(old, {});
assertEqual(migrated.description, 'Segments: Gym', 'Old entries are taken out of the description');
assertEqual(days({ ...old, ...migrated }, at(1, 5, 0), at(1, 10, 0)), ['1/5', '1/7', '1/9'], 'and the same days stay skipped');

// --- Moving the whole series ---
// 9 AM to 5 PM crosses midnight UTC, which used to change which day was skipped.
const newStart = at(1, 5, 17);
const shift = newStart.getTime() - at(1, 5, 9).getTime();
const moved = { ...skipped, ...updateExclusions(skipped, { shift }), start: newStart };
assertEqual(days(moved, at(1, 5, 0), at(1, 10, 0)), ['1/5', '1/6', '1/8', '1/9'], 'The same days stay skipped after moving 9 AM to 5 PM');

// --- Month lengths ---
const monthly = series(at(1, 31, 9), { recurrenceRule: 'monthly' });
assertEqual(days(monthly, at(1, 1, 0), at(6, 1, 0)), ['1/31', '2/28', '3/31', '4/30', '5/31'], 'Monthly on the 31st returns to the 31st after short months');

// --- Ids ---
assertEqual(parseInstanceId('abc_2026-01-07T17:00:00.000Z'), { id: 'abc', occurrence: '2026-01-07T17:00:00.000Z' }, 'Reads the series and day from an instance id');
assertEqual(parseInstanceId('abc'), { id: 'abc' }, 'A one-off event has no occurrence');

console.log(`\nPassed: ${passed}\nFailed: ${failed}`);
if (failed > 0) process.exit(1);
