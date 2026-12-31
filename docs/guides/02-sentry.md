# 🐛 Sentry Error Tracking Setup (~45 min)

Without Sentry you only learn about prod errors when a user complains.
Sentry's free tier covers 5,000 errors/month — more than enough.

---

## Step 1 — Create Sentry account & project

1. Go to [sentry.io](https://sentry.io) → Sign up (free)
2. **Create a new project** → Platform: **Next.js**
3. Name it `scheduler-2027`
4. Copy the **DSN** — looks like `https://abc123@o123.ingest.sentry.io/456`

---

## Step 2 — Install the SDK

```bash
cd /path/to/scheduler-next
npm install @sentry/nextjs
```

Run the Sentry wizard (it sets up config files automatically):

```bash
npx @sentry/wizard@latest -i nextjs
```

The wizard will:
- Create `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`
- Add `withSentryConfig()` wrapper to `next.config.ts`
- Ask for your DSN — paste it in

---

## Step 3 — Add env var to Vercel

In **Vercel → your project → Settings → Environment Variables**:

| Key | Value |
|---|---|
| `SENTRY_DSN` | `https://abc123@o123.ingest.sentry.io/456` |
| `SENTRY_ORG` | Your Sentry org slug |
| `SENTRY_PROJECT` | `scheduler-2027` |
| `SENTRY_AUTH_TOKEN` | From Sentry → Settings → Auth Tokens |

---

## Step 4 — Wrap API routes (optional but recommended)

For structured error reporting in your API routes, you can wrap handlers:

```ts
// Example in src/app/api/events/route.ts
import * as Sentry from '@sentry/nextjs';

export const POST = Sentry.withServerActionInstrumentation(
  'events-post',
  async (req: Request) => {
    // ... your existing code
  }
);
```

The auto-instrumentation from the wizard handles most cases without
manual wrapping.

---

## Step 5 — Test it

```bash
# In your dev server
# Visit a route that throws on purpose, or add temporarily:
throw new Error("Sentry test error");
```

Check Sentry dashboard — the error should appear within ~30 seconds.

---

## Step 6 — Set up alerts

1. Sentry → **Alerts → Create Alert**
2. **Issue alert** → fires when a new error first appears
3. Notify via email or Slack

**Recommended rules:**
- Alert when: A new issue is created AND it occurs > 1 time
- Alert when: Issue frequency > 10 events in 1 hour

---

## What Sentry catches automatically

- Unhandled exceptions in API routes
- React rendering errors (via error boundaries)
- Slow requests / performance regressions
- Build errors uploaded as source maps (so you see original code, not minified)

