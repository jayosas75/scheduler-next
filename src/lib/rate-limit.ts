import { createHmac } from 'node:crypto';
import { prisma } from '@/lib/prisma';

/**
 * Rate limiter for the auth endpoints. Counts live in the database, so every
 * serverless instance shares them and a restart doesn't clear them.
 *
 * Each key gets a fixed window that starts at its first hit.
 */

export function getClientIp(req: Request): string {
    const xff = req.headers.get('x-forwarded-for');
    if (xff) return xff.split(',')[0].trim();
    return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

interface RateLimitResult {
    allowed: boolean;
    /** Seconds until the window frees up (only meaningful when blocked). */
    retryAfter: number;
}

/**
 * Records a hit and reports whether the caller is within the limit.
 *
 * @param key    Unique identifier, e.g. `login:1.2.3.4`.
 * @param limit  Max hits allowed within the window.
 * @param windowMs  Window size in milliseconds.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    // Keys contain IP and email addresses, so only a keyed hash is stored.
    const id = createHmac('sha256', process.env.AUTH_SECRET ?? '').update(key).digest('hex');

    try {
        // One statement, so simultaneous requests can't read the same count.
        const [row] = await prisma.$queryRaw<{ count: number; retryAfter: number }[]>`
            INSERT INTO "RateLimit" ("key", "count", "resetAt")
            VALUES (${id}, 1, now() + ${windowMs}::int * interval '1 millisecond')
            ON CONFLICT ("key") DO UPDATE SET
                "count" = CASE WHEN "RateLimit"."resetAt" <= now() THEN 1 ELSE "RateLimit"."count" + 1 END,
                "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
            RETURNING "count", CEIL(EXTRACT(EPOCH FROM "resetAt" - now()))::int AS "retryAfter"`;

        // Clear out finished windows whenever a new one starts.
        if (row.count === 1) {
            await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
        }

        return { allowed: row.count <= limit, retryAfter: Math.max(1, row.retryAfter) };
    } catch (err) {
        // Let the request through. If the whole database is down, it fails at the
        // account lookup anyway; if only this table is, people can still sign in.
        console.error('[rate-limit] could not count this request:', err);
        return { allowed: true, retryAfter: 0 };
    }
}
