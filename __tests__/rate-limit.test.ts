// The shared rate limiter, against the local database. No server needed.

import { createHmac, randomUUID } from 'node:crypto';

if (!process.env.DATABASE_URL) {
    console.log('⏭  Skipping rate-limit test (DATABASE_URL not set)');
    process.exit(0);
}

console.log('🧪 Testing the shared rate limiter...\n');

let passed = 0;
let failed = 0;
function assert(cond: boolean, msg: string) {
    if (cond) { console.log(`✅ PASS: ${msg}`); passed++; }
    else      { console.error(`❌ FAIL: ${msg}`); failed++; }
}

const HOUR = 60 * 60 * 1000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
    const { rateLimit } = await import('../src/lib/rate-limit');
    const { prisma } = await import('../src/lib/prisma');
    const run = `test:${randomUUID()}`;
    // Only ever look at or delete this run's own rows.
    const hash = (name: string) => createHmac('sha256', process.env.AUTH_SECRET ?? '').update(`${run}:${name}`).digest('hex');
    const mine = ['a', 'b', 'burst', 'short', 'sweep'].map(hash);

    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(`${run}:a`, 3, HOUR));
    assert(results.map((r) => r.allowed).join() === 'true,true,true,false', 'allows the limit, then blocks');
    assert(results[3].retryAfter > 3590 && results[3].retryAfter <= 3600, `says how long to wait (got ${results[3].retryAfter}s)`);
    assert((await rateLimit(`${run}:b`, 3, HOUR)).allowed, 'another key has its own count');

    // Simultaneous requests are how separate servers would race each other.
    const burst = await Promise.all(Array.from({ length: 40 }, () => rateLimit(`${run}:burst`, 10, HOUR)));
    const letIn = burst.filter((r) => r.allowed).length;
    assert(letIn === 10, `40 requests at once: exactly 10 get in (got ${letIn})`);

    await rateLimit(`${run}:short`, 1, 300);
    assert(!(await rateLimit(`${run}:short`, 1, 300)).allowed, 'a short window blocks while it is open');
    await sleep(400);
    assert((await rateLimit(`${run}:short`, 1, 300)).allowed, 'and allows again once it has passed');

    assert(await prisma.rateLimit.count({ where: { key: hash('a') } }) === 1, 'counts are stored under a hash');
    assert(await prisma.rateLimit.count({ where: { key: { contains: run } } }) === 0, 'the IP or email itself is never stored');

    await sleep(400);
    await rateLimit(`${run}:sweep`, 1, HOUR);
    assert(await prisma.rateLimit.count({ where: { key: hash('short') } }) === 0, 'finished windows are cleared out');
    assert(await prisma.rateLimit.count({ where: { key: hash('a') } }) === 1, 'open windows are kept');

    await prisma.rateLimit.deleteMany({ where: { key: { in: mine } } });

    // An unusable window makes the query fail, standing in for a broken table.
    const realError = console.error;
    let logged = false;
    console.error = () => { logged = true; };
    const broken = await rateLimit(`${run}:broken`, 1, Number.NaN);
    console.error = realError;
    assert(broken.allowed && logged, 'a database error is logged and lets the request through');

    await prisma.$disconnect();
    console.log(`\n-----------------------\nTests Completed: ${passed + failed}\nPassed: ${passed}\nFailed: ${failed}`);
    process.exit(failed === 0 ? 0 : 1);
}

main();
