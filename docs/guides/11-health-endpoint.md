# 💓 Health Check Endpoint (15 min)

A dedicated `/api/health` endpoint that uptime monitors can ping. Returns 200
when the DB is reachable, 503 when it's not — much cleaner than pinging
`/api/auth/csrf`.

---

## Create src/app/api/health/route.ts

```ts
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic'; // never cache

export async function GET() {
    const start = Date.now();
    try {
        await prisma.$queryRaw`SELECT 1`;
        return NextResponse.json({
            status: 'ok',
            db: 'connected',
            latencyMs: Date.now() - start,
            ts: new Date().toISOString(),
        });
    } catch (err) {
        console.error('[health] DB check failed:', err);
        return NextResponse.json(
            { status: 'error', db: 'unreachable', ts: new Date().toISOString() },
            { status: 503 }
        );
    }
}
```

---

## Add to CSP allowlist (not needed — it's internal)

The health endpoint is public but unauthenticated — that's intentional. It
reveals only connection status, not any user data.

---

## Monitor this URL

In UptimeRobot / Better Stack, set your monitor URL to:
```
https://laviestellaire.com/api/health
```

Expected response:
```json
{ "status": "ok", "db": "connected", "latencyMs": 45, "ts": "..." }
```

