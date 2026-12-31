# ⚡ Upstash Redis — Distributed Rate Limiting (~2 hrs)

**Why this matters:** Your current rate limiter (`src/lib/rate-limit.ts`) is
in-memory. On Vercel serverless, every cold start gets a fresh empty Map — so
the rate limit resets constantly and doesn't work for real DDoS protection.
Upstash Redis is persistent, distributed, and has a free tier.

---

## Step 1 — Create Upstash account & database

1. Go to [upstash.com](https://upstash.com) → Sign up (free)
2. **Create a Redis database** → Region: **US-East-1** (closest to Vercel's default)
3. Name: `scheduler-rate-limit`
4. Copy these two values from the dashboard:
   - `UPSTASH_REDIS_REST_URL` (looks like `https://xxx.upstash.io`)
   - `UPSTASH_REDIS_REST_TOKEN` (long string)

---

## Step 2 — Add env vars to Vercel

Vercel → your project → Settings → Environment Variables:

| Key | Value |
|---|---|
| `UPSTASH_REDIS_REST_URL` | `https://xxx.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | `AXxx...` |

Also add them to your local `.env` for testing.

---

## Step 3 — Install the SDK

```bash
npm install @upstash/ratelimit @upstash/redis
```

---

## Step 4 — Replace src/lib/rate-limit.ts

Replace the entire file with this:

```ts
// src/lib/rate-limit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Lazily initialized so local dev (no UPSTASH vars) falls back gracefully.
let _redis: Redis | null = null;
let _limiter: Ratelimit | null = null;

function getLimiter(): Ratelimit | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null; // dev fallback: no limiting

    if (!_limiter) {
        _redis = new Redis({ url, token });
        _limiter = new Ratelimit({
            redis: _redis,
            limiter: Ratelimit.slidingWindow(10, '1 m'),
            analytics: true,
        });
    }
    return _limiter;
}

export function getClientIp(req: Request): string {
    const xff = req.headers.get('x-forwarded-for');
    if (xff) return xff.split(',')[0].trim();
    return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export interface RateLimitResult {
    allowed: boolean;
    retryAfter: number;
}

export async function rateLimit(
    key: string,
    limit: number,
    windowMs: number,
): Promise<RateLimitResult> {
    const limiter = getLimiter();
    if (!limiter) {
        // No Upstash configured — allow all (dev mode)
        return { allowed: true, retryAfter: 0 };
    }
    // Map the old (limit, windowMs) signature to Upstash's window config.
    // For simplicity, use a new limiter per unique (limit, window) combo.
    const windowSec = Math.round(windowMs / 1000);
    const rl = new Ratelimit({
        redis: _redis!,
        limiter: Ratelimit.slidingWindow(limit, `${windowSec} s`),
        prefix: `rl:${limit}:${windowSec}`,
    });
    const { success, reset } = await rl.limit(key);
    const retryAfter = success ? 0 : Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return { allowed: success, retryAfter };
}
```

**Note:** After this change, `rateLimit()` becomes async. You'll need to
update the 4 call sites that currently call it synchronously:
- `src/app/api/auth/register/route.ts`
- `src/auth.ts` (login limiter)
- `src/app/api/auth/forgot-password/route.ts`
- `src/app/api/auth/reset-password/route.ts`

Add `await` before each `rateLimit(...)` call.

---

## Step 5 — Test

```bash
npm run dev
# Hit /api/auth/register 6+ times in a minute
# Should get 429 after the 5th
```

---

## Free tier limits

- 10,000 commands/day
- Each rate-limit check = 1 command
- At 100 registrations/day, you'll use ~100 commands → well within free tier

