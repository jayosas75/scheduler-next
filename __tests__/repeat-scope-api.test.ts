// "Only this day", "all days" and "this day and later" against the real /api/events.
//
// Like the other server tests it skips when DATABASE_URL is unset or no server
// answers at TEST_BASE_URL. It signs its own session cookies, so it doesn't use
// up the login rate limit that the auth tests share.

import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { encode } from 'next-auth/jwt';

const BASE_URL = process.env.TEST_BASE_URL ?? 'http://localhost:3000';
const COOKIE = 'authjs.session-token';

if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
    console.log('⏭  Skipping repeat-scope-api test (DATABASE_URL or AUTH_SECRET not set)');
    process.exit(0);
}

let passed = 0;
let failed = 0;
function assertEqual(actual: unknown, expected: unknown, message: string) {
    if (JSON.stringify(actual) === JSON.stringify(expected)) { console.log(`✅ PASS: ${message}`); passed++; }
    else { console.error(`❌ FAIL: ${message}\n   expected ${JSON.stringify(expected)}\n   got      ${JSON.stringify(actual)}`); failed++; }
}

const prisma = new PrismaClient();
const emails = ['owner', 'other'].map(who => `repeat-${who}-${randomUUID()}@example.test`);

/** Creates a user and returns a function that calls the API as them. */
async function signedIn(email: string) {
    await prisma.user.create({ data: { email, name: 'Repeat Test' } });
    const token = await encode({ token: { email }, secret: process.env.AUTH_SECRET!, salt: COOKIE });
    return async (method: string, body?: unknown, query = '') => {
        const res = await fetch(`${BASE_URL}/api/events${query}`, {
            method,
            headers: { 'Content-Type': 'application/json', Cookie: `${COOKIE}=${token}` },
            body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, data: await res.json() };
    };
}

const day = (d: number, hour = 17) => `2026-01-${String(d).padStart(2, '0')}T${hour}:00:00.000Z`;
const content = (label: string) => ({
    title: label, description: `Segments: ${label}`, category: 'health', details: null,
    segments: [{ offset: 0, label, category: 'health' }],
});
const daily = { ...content('Gym'), start: day(5), end: day(5, 18), recurrenceRule: 'daily', recurrenceEnd: day(20) };
const oneOff = (label: string, d: number) => ({ ...content(label), start: day(d), end: day(d, 18), recurrenceRule: null, recurrenceEnd: null });

async function main() {
    const up = await fetch(`${BASE_URL}/api/auth/csrf`).then(r => r.ok, () => false);
    if (!up) {
        console.log(`⏭  Skipping repeat-scope-api test (no server at ${BASE_URL})`);
        return;
    }
    console.log(`🧪 Running Repeat Scope API Tests against ${BASE_URL}...\n`);

    const owner = await signedIn(emails[0]);
    const other = await signedIn(emails[1]);
    const all = async () => (await owner('GET')).data;
    const find = async (id: string) => (await all()).find((e: { id: string }) => e.id === id);

    const { data: series } = await owner('POST', daily);

    // --- Only this day ---
    const swim = await owner('POST', { ...oneOff('Swim', 7), replaces: { id: series.id, occurrence: day(7) } });
    assertEqual(swim.status, 201, 'Changing one day creates the replacement');
    assertEqual(swim.data.recurrenceRule, null, 'The replacement does not repeat (it used to start a second series)');
    assertEqual((await find(series.id)).excludedDates, JSON.stringify([day(7)]), 'The series skips that day');
    assertEqual((await find(series.id)).segments[0].label, 'Gym', 'Other days keep their content');

    const skip = await owner('PATCH', { id: series.id, skip: day(9) });
    assertEqual(skip.data.excludedDates, JSON.stringify([day(7), day(9)]), 'Deleting one day skips it too');

    // --- Someone else's series ---
    const before = (await all()).length;
    assertEqual((await other('POST', { ...oneOff('Hijack', 8), replaces: { id: series.id, occurrence: day(8) } })).status, 404, "Can't replace a day in another user's series");
    assertEqual((await other('PATCH', { id: series.id, title: 'Hijack' })).status, 404, "Can't edit another user's series");
    assertEqual((await other('DELETE', undefined, `?id=${series.id}`)).status, 404, "Can't delete another user's series");
    assertEqual((await other('GET')).data.length, 0, 'and the refused replacement was not created');

    // --- All days ---
    const run = await owner('PATCH', { id: series.id, ...content('Run'), recurrenceRule: 'daily', recurrenceEnd: day(20) });
    assertEqual([run.status, run.data.title, run.data.segments.map((s: { label: string }) => s.label)], [200, 'Run', ['Run']], 'Changing all days updates the series in place');
    assertEqual([run.data.start, run.data.excludedDates], [day(5), JSON.stringify([day(7), day(9)])], 'without losing its first day or skipped days');
    assertEqual((await all()).length, before, 'and without creating another event');

    const moved = await owner('PATCH', { id: series.id, start: day(5, 19), end: day(5, 20) });
    assertEqual([moved.data.excludedDates, moved.data.recurrenceEnd], [JSON.stringify([day(7, 19), day(9, 19)]), day(20, 19)], 'Moving all days moves the skipped days and end date too');

    // --- This day and later ---
    const later = await owner('POST', {
        ...content('Yoga'), start: day(12, 19), end: day(12, 20), recurrenceRule: 'weekly', recurrenceEnd: null,
        replaces: { id: series.id, occurrence: day(12, 19), following: true },
    });
    assertEqual((await find(series.id)).recurrenceEnd, day(12, 19), 'A new repeat pattern ends the old series on that day');
    assertEqual([later.data.recurrenceRule, later.data.excludedDates], ['weekly', JSON.stringify([day(7, 19), day(9, 19)])], 'and the new one still skips the days already changed');

    // --- Bad input ---
    assertEqual((await owner('POST', { ...oneOff('X', 7), replaces: { id: series.id, occurrence: 'tuesday' } })).status, 400, 'Rejects a malformed day');
    assertEqual((await owner('PATCH', { id: series.id, title: '' })).status, 400, 'Rejects an empty title');

    assertEqual((await owner('DELETE', undefined, `?id=${series.id}`)).status, 200, 'Deleting all days removes the series');
    assertEqual([await find(series.id), (await find(swim.data.id)).title], [undefined, 'Swim'], 'but keeps a day that was changed on its own');
}

main()
    .catch(err => { console.error(err); failed++; })
    .finally(async () => {
        await prisma.user.deleteMany({ where: { email: { in: emails } } }).catch(() => {});
        await prisma.$disconnect();
        console.log(`\nPassed: ${passed}\nFailed: ${failed}`);
        if (failed > 0) process.exit(1);
    });
