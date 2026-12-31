// Unit tests for the shared email schema. No DB, no env.
//
// Sign-up, sign-in and forgot-password must all turn the same address into the
// same string, or an account can be created that never gets a reset email.

import { readFileSync } from 'node:fs';
import { emailSchema } from '../src/lib/email-schema';

console.log('🧪 Testing email schema...\n');

let passed = 0;
let failed = 0;
function assert(cond: boolean, msg: string) {
    if (cond) { console.log(`✅ PASS: ${msg}`); passed++; }
    else      { console.error(`❌ FAIL: ${msg}`); failed++; }
}

assert(emailSchema.parse('Jane@Example.com') === 'jane@example.com', 'capitals are lowercased');
assert(emailSchema.parse('  jane@example.com ') === 'jane@example.com', 'surrounding spaces are trimmed');
assert(emailSchema.parse('jane@example.com') === 'jane@example.com', 'a lowercase address is unchanged');
assert(!emailSchema.safeParse('not-an-email').success, 'an invalid address is rejected');
assert(!emailSchema.safeParse('').success, 'an empty address is rejected');
assert(!emailSchema.safeParse(undefined).success, 'a missing address is rejected');

for (const file of [
    'src/auth.ts',
    'src/app/api/auth/register/route.ts',
    'src/app/api/auth/forgot-password/route.ts',
]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert(source.includes('email: emailSchema'), `${file} uses the shared schema`);
}

console.log(`\n-----------------------\nTests Completed: ${passed + failed}\nPassed: ${passed}\nFailed: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
