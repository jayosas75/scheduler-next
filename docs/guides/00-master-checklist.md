# 🗺️ Scheduler // 2027 — Master Launch Checklist

> Last updated: 2026-12-30
> Status key: ✅ Done · ⏳ In progress · ☐ Not started · 🤖 Code already written (just needs deploy)

---

## 🔴 P0 — Must do before you share the link publicly

### Security (ALL DONE ✅)
- ✅ Patch CVEs (`63f75c7`)
- ✅ Password policy — min 8 chars + complexity
- ✅ Login rate-limit (10/min, 50/hr)
- ✅ Email enumeration fix on register
- ✅ Auth log hardening (IP only, not email)
- ✅ auth.config.ts / middleware.ts reconciled (2026-09-13)

### Code Fixes Applied (2026-09-13) — released 2026-12-30
- ✅ Import file size cap (1 MB max) → `src/app/api/import/route.ts`
- ✅ New-user signup email alert → `src/lib/email.ts` + `src/app/api/auth/register/route.ts`
- ✅ robots.txt fixed (landing page now indexable)
- ✅ OG meta tags added to `src/app/layout.tsx`
- ✅ `prisma migrate deploy` wired into build script

### Admin steps still needed (you do these manually)
- ✅ **[SUPABASE] Baseline prod DB** (2026-12-30)
- ☐ **[SUPABASE] Decide on backups** — the Free plan has none, see `docs/guides/01-supabase-setup.md`
- ✅ **[ENV] Add NOTIFY_EMAIL to Vercel env vars** — your email for signup alerts
- ✅ **[ENV] Update RESEND_FROM** to `Scheduler 2027 <support@laviestellaire.com>` in Vercel
- ☐ **[SENTRY] Set up error tracking** — see `docs/guides/02-sentry.md`
- ✅ **[PRIVACY] Add Privacy Policy + ToS pages** (2026-12-30)
- ☐ **[DNS] Add DMARC rua= reporting address** — see `docs/guides/07-dmarc.md`

---

## 🟡 P1 — First week after launch

- ☐ **[UPSTASH] Distributed rate-limiting** — see `docs/guides/03-upstash.md`
- ✅ **[CAPTCHA] Cloudflare Turnstile on register/forgot** (2026-12-30) — see `docs/guides/04-captcha.md`
- ☐ **[AUTH] Email verification before first login** — see `docs/guides/05-email-verification.md`
- ☐ **[OPS] Uptime monitoring (UptimeRobot)** — see `docs/guides/08-uptime-monitoring.md`
- ☐ **[ANALYTICS] Vercel Analytics** — see `docs/guides/09-analytics.md`
- ☐ **[UX] Account deletion UI** — see `docs/guides/10-account-deletion.md`
- ☐ **[UX] Data export ("Download my data")** — 1 hr, reuse iCal export logic

---

## 🔵 P2 — First month

- ☐ Resend webhook → log delivery failures
- ☐ Daily ops digest email (Vercel cron)
- ☐ 2FA / TOTP via otplib
- ☐ Have I Been Pwned on register/reset
- ☐ OAuth providers (Google / Apple)
- ☐ Admin role + admin dashboard
- ☐ Loading + error states audit
- ☐ Accessibility pass (axe DevTools)
- ☐ Mobile testing matrix (Safari iOS, Chrome Android)
- ☐ Empty state / onboarding overlay on first `/calendar` visit
- ☐ Landing page tweaks: demo screenshot, social proof, visible CTA
- ☐ SEO: sitemap.ts, structured data
- ☐ Help link in header → `/about` or `/help`
- ☐ "What's new" / changelog page
- ☐ HSTS `includeSubDomains; preload` (after confirming all subdomains are HTTPS)

---

## 📦 Env vars you need in Vercel

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | Supabase pooler URL | Already set |
| `DIRECT_URL` | Supabase direct URL | Already set |
| `AUTH_SECRET` | Random 32-byte string | Already set |
| `AUTH_URL` | `https://laviestellaire.com` | Already set |
| `RESEND_API_KEY` | From Resend dashboard | Must be set |
| `RESEND_FROM` | `Scheduler 2027 <support@laviestellaire.com>` | ✅ Set |
| `NOTIFY_EMAIL` | Your personal email | ✅ Set |

---

## 🧰 Third-party services to sign up for

| Service | Purpose | Cost | Priority |
|---|---|---|---|
| **Sentry** | Error tracking | Free (5k/mo) | P0 |
| **Upstash Redis** | Distributed rate-limiting | Free (10k cmd/day) | P1 |
| **Cloudflare Turnstile** | CAPTCHA | Free | P1 |
| **UptimeRobot** | Uptime ping every 5 min | Free (50 monitors) | P1 |
| **Vercel Analytics** | Traffic + web vitals | Free on Hobby | P1 |
| **Supabase Pro** | Point-in-time DB recovery | $25/mo | When you have users |

