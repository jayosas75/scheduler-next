# 🚀 Public Launch Plan — Scheduler // 2027

> **See `docs/guides/00-master-checklist.md` for the condensed to-do list.**

A prioritized, realistic checklist for opening **Scheduler // 2027** to
hundreds of users on `laviestellaire.com`.

---

## ✅ DONE — P0 Security

- [x] Patch dependency CVEs (`63f75c7`)
- [x] Password min 8 chars + complexity (`63f75c7`)
- [x] Login rate-limit 10/min + 50/hr (`ae68d96`)
- [x] Email enumeration fix on register (`8812cac`)
- [x] Auth log hardening — IP only (`126dc06`)
- [x] DB baseline migration `0_init` — local resolved

---

## ✅ DEPLOYED — Code fixes from 2026-09-13 (released 2026-12-30)

- [x] **Import file size cap** (1 MB, 413 on oversize) → `src/app/api/import/route.ts`
- [x] **Signup owner notification** — `NOTIFY_EMAIL` env var triggers email on new user → `src/lib/email.ts` + `src/app/api/auth/register/route.ts`
- [x] **auth.config.ts thinned** — duplicate route-guard removed, middleware is single source of truth
- [x] **robots.ts fixed** — landing page now indexable, `/calendar` still blocked
- [x] **OG meta tags** — title, description, og:, twitter: in `src/app/layout.tsx`
- [x] **`prisma migrate deploy` wired** into build script (`package.json`)
- [x] **`/api/health` endpoint** — for uptime monitor pings

---

## ⏳ P0 — Still outstanding (YOU do these, not code)

> ### ▶ DO THIS NEXT (in order)

### 1. Baseline prod DB — ✅ done 2026-12-30

📖 Details: `docs/guides/01-supabase-setup.md`

### 2. Add NOTIFY_EMAIL to Vercel env vars — ✅ done 2026-12-30

Vercel → your project → Settings → Environment Variables:

| Key | Value |
|---|---|
| `NOTIFY_EMAIL` | `your-personal-email@gmail.com` |
| `RESEND_FROM` | `Scheduler 2027 <support@laviestellaire.com>` |

### 3. Decide on backups — 5 min

The Free plan has no automatic backups. Export the data yourself, or upgrade to Pro.

📖 See `docs/guides/01-supabase-setup.md`

### 4. Sentry error tracking — 45 min

📖 See `docs/guides/02-sentry.md`

### 5. Privacy Policy + Terms of Service — ✅ live 2026-12-30

### 6. DMARC rua= reporting — 10 min

📖 See `docs/guides/07-dmarc.md`

---

## 🟡 P1 — First week after launch

- [ ] **Upstash Redis rate-limiting** (current limiter is in-memory — doesn't work on serverless cold starts) → `docs/guides/03-upstash.md`
- [x] **CAPTCHA** on register + forgot-password (released 2026-12-30) → `docs/guides/04-captcha.md`
- [ ] **Email verification** before first login → `docs/guides/05-email-verification.md`
- [ ] **Uptime monitoring** (UptimeRobot, free) → `docs/guides/08-uptime-monitoring.md`
  - Monitor URL: `https://laviestellaire.com/api/health`
- [ ] **Vercel Analytics** (5 min, free) → `docs/guides/09-analytics.md`
- [ ] **Account deletion UI + data export** (GDPR required) → `docs/guides/10-account-deletion.md`
- [ ] **Resend webhook** → log email bounces/complaints
- [x] **New-user alert email**

---

## 🔵 P2 — First month

### Security depth
- [ ] 2FA / TOTP via `otplib`
- [ ] Session config audit (30-day JWT default — shorten?)
- [ ] Have I Been Pwned on register/reset
- [ ] OAuth providers (Google / Apple)
- [ ] Admin role + admin dashboard

### UI / UX
- [ ] Loading + error states audit (login, register, forgot, reset, event create, import)
- [ ] Accessibility pass (axe DevTools)
- [ ] Mobile testing matrix (Safari iOS, Chrome Android)
- [ ] Empty state / onboarding overlay on first `/calendar` visit
- [ ] Landing tweaks: demo screenshot, social proof line, CTA prominence
- [ ] HSTS `includeSubDomains; preload` (after confirming all subdomains are HTTPS)

### Growth
- [ ] SEO: `sitemap.ts`, structured data for landing page
- [ ] `og:image` — a proper social share image for laviestellaire.com
- [ ] Help link in header → `/about` or new `/help` page
- [ ] "What's new" / changelog page
- [ ] Resend domain warm-up (ramp slowly to avoid spam filters)
- [ ] Daily ops digest email (Vercel Scheduled Functions)

---

## 🧰 Third-party services to sign up for

| Tool | Purpose | Cost | Guide |
|---|---|---|---|
| **Sentry** | Error tracking | Free (5k/mo) | `02-sentry.md` |
| **Upstash Redis** | Distributed rate-limiting | Free (10k/day) | `03-upstash.md` |
| **Cloudflare Turnstile** | CAPTCHA | Free | `04-captcha.md` |
| **UptimeRobot** | Uptime ping | Free (50 monitors) | `08-uptime-monitoring.md` |
| **Vercel Analytics** | Traffic / Web Vitals | Free (Hobby plan) | `09-analytics.md` |
| **Resend** | Transactional email | Already done ✅ | — |
| **Supabase Pro** | Point-in-time DB recovery | $25/mo | When you have real users |

---

## 📦 Required env vars (Vercel)

| Variable | Status | Notes |
|---|---|---|
| `DATABASE_URL` | ✅ Set | Supabase pooler URL |
| `DIRECT_URL` | ✅ Set | Supabase direct URL (for migrations) |
| `AUTH_SECRET` | ✅ Set | Random 32-byte string |
| `AUTH_URL` | ✅ Set | `https://laviestellaire.com` |
| `RESEND_API_KEY` | ✅ Set | From Resend dashboard |
| `RESEND_FROM` | ✅ Set | `Scheduler 2027 <support@laviestellaire.com>` |
| `NOTIFY_EMAIL` | ✅ Set | Your email for new-signup alerts |

