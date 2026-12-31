# 📡 Uptime Monitoring Setup (20 min)

Know when your site goes down before your users do.

---

## Option A — UptimeRobot (free, 50 monitors)

1. Go to [uptimerobot.com](https://uptimerobot.com) → Sign up free
2. **+ Add New Monitor**
   - Monitor type: **HTTP(s)**
   - Friendly name: `Scheduler 2027 — Main`
   - URL: `https://laviestellaire.com/api/auth/csrf`
   - Monitoring interval: **5 minutes**
3. **Alert contacts** → add your email
4. Repeat for:
   - `https://laviestellaire.com` (landing page)
   - `https://laviestellaire.com/api/auth/csrf` (auth API)

Why `/api/auth/csrf`? It's a lightweight NextAuth endpoint that exercises your
DB connection — if it returns 200, the app is up AND Supabase is reachable.

---

## Option B — Better Stack (free, 10 monitors, nicer UI)

1. Go to [betterstack.com/uptime](https://betterstack.com/uptime) → Sign up
2. **+ New monitor** → same URL and interval as above
3. Better Stack has a public status page you can share with users

---

## Recommended alert setup

- Alert after **2 consecutive failures** (avoids noise from transient blips)
- Alert channels: email + phone SMS if available
- Add yourself as the only contact for now — no need for Slack/PagerDuty yet

---

## Local health check endpoint (optional but pro)

Add `src/app/api/health/route.ts`:

```ts
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        // Lightweight DB ping
        await prisma.$queryRaw`SELECT 1`;
        return NextResponse.json({ status: 'ok', ts: Date.now() });
    } catch (err) {
        console.error('[health] DB ping failed:', err);
        return NextResponse.json({ status: 'error' }, { status: 503 });
    }
}
```

Then monitor `https://laviestellaire.com/api/health` instead of `/api/auth/csrf`.
The health endpoint gives you a clear 503 when the DB is down rather than a
cryptic auth error.

