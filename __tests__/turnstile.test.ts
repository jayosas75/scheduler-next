// Unit tests for the Turnstile bot check. No DB; Cloudflare is stubbed.

import { getTurnstileSiteKey, verifyTurnstile } from '../src/lib/turnstile';

console.log('🧪 Testing Turnstile bot check...\n');

let passed = 0;
let failed = 0;
function assert(cond: boolean, msg: string) {
    if (cond) { console.log(`✅ PASS: ${msg}`); passed++; }
    else      { console.error(`❌ FAIL: ${msg}`); failed++; }
}

function setKeys(siteKey?: string, secret?: string) {
    delete process.env.TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    if (siteKey) process.env.TURNSTILE_SITE_KEY = siteKey;
    if (secret) process.env.TURNSTILE_SECRET_KEY = secret;
}

const calls: Record<string, unknown>[] = [];
function stubCloudflare(reply: () => Response) {
    calls.length = 0;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
        calls.push(JSON.parse(String(init?.body)));
        return reply();
    }) as typeof fetch;
}

// The rejections below are deliberate, so keep their logs out of the output.
console.warn = () => {};
const realError = console.error;
const quietly = async <T>(fn: () => T | Promise<T>): Promise<T> => {
    console.error = () => {};
    try { return await fn(); } finally { console.error = realError; }
};

async function main() {
    stubCloudflare(() => Response.json({ success: true }));
    setKeys();
    assert(getTurnstileSiteKey() === undefined, 'no keys: no widget');
    assert(await verifyTurnstile(undefined, '203.0.113.1'), 'no keys: requests pass');

    for (const [siteKey, secret, label] of [['site', undefined, 'site key'], [undefined, 'secret', 'secret key']] as const) {
        setKeys(siteKey, secret);
        assert(await quietly(() => getTurnstileSiteKey()) === undefined, `only the ${label}: no widget`);
        assert(await quietly(() => verifyTurnstile(undefined, '203.0.113.1')), `only the ${label}: requests pass`);
    }

    setKeys('site', ' secret\n');
    assert(getTurnstileSiteKey() === 'site', 'both keys: the widget gets the site key');
    for (const bad of [undefined, '', 42, 'x'.repeat(2049)]) {
        assert(!(await verifyTurnstile(bad, '203.0.113.1')), `a ${bad === '' ? 'blank' : typeof bad} token is rejected`);
    }
    assert(calls.length === 0, 'unusable tokens never reach Cloudflare');

    assert(await verifyTurnstile('good', '203.0.113.1'), 'a genuine token passes');
    assert(calls[0].secret === 'secret' && calls[0].response === 'good' && calls[0].remoteip === '203.0.113.1', 'sends the trimmed secret, token and IP');
    await verifyTurnstile('good', 'unknown');
    assert(!('remoteip' in calls[1]), 'an unknown IP is left out');

    stubCloudflare(() => Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] }));
    assert(!(await verifyTurnstile('used', '203.0.113.1')), 'a used token is rejected');
    stubCloudflare(() => new Response('<html>', { status: 502 }));
    assert(!(await quietly(() => verifyTurnstile('good', '203.0.113.1'))), 'a broken reply is rejected');
    stubCloudflare(() => { throw new Error('offline'); });
    assert(!(await quietly(() => verifyTurnstile('good', '203.0.113.1'))), 'an unreachable Cloudflare is rejected');

    console.log(`\n-----------------------\nTests Completed: ${passed + failed}\nPassed: ${passed}\nFailed: ${failed}`);
    process.exit(failed === 0 ? 0 : 1);
}

main();
