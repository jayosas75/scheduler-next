# 📊 Analytics Setup (5-20 min)

Track who's using your app without creepy Google tracking.

---

## Option A — Vercel Analytics (recommended, 5 min, free)

Vercel has built-in analytics that tracks page views, unique visitors, and
Web Vitals (CLS, LCP, FID). Privacy-friendly — no cookies, no GDPR banner needed.

### Step 1 — Enable in Vercel dashboard

1. Vercel → your project → **Analytics** tab → **Enable**
2. That's it for the dashboard part.

### Step 2 — Install the package

```bash
npm install @vercel/analytics
```

### Step 3 — Add to layout.tsx

```tsx
import { Analytics } from '@vercel/analytics/react';

// Inside RootLayout, at the bottom of <body>:
<Analytics />
```

You'll see data within 24 hours of deploying.

---

## Option B — Plausible Analytics ($9/mo, no cookie banner)

Plausible is a paid privacy-first analytics tool with a beautiful dashboard.
Worth it once you have real users.

1. Go to [plausible.io](https://plausible.io) → 30-day free trial
2. Add your domain: `laviestellaire.com`
3. Add their script to `layout.tsx`:

```tsx
<Script
  defer
  data-domain="laviestellaire.com"
  src="https://plausible.io/js/plausible.js"
/>
```

4. Add to your CSP in `middleware.ts`:
```ts
"script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://plausible.io",
"connect-src 'self' https://plausible.io",
```

---

## What to track

For a calendar app, the most useful metrics are:
- **Signup conversion** — of landing page visitors, what % register?
- **Weekly active users (WAU)** — are retained users coming back?
- **Import usage** — how many users import a calendar?

Vercel Analytics gives you page views by route automatically. For custom
events (signup, import), you'd need Plausible's event API or Vercel's
`track()` function.

