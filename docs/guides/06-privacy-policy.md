# ⚖️ Privacy Policy + Terms of Service

Required by California law (CCPA) and EU law (GDPR) if any EU residents
use your app. Also required by Resend's ToS — they can suspend your account
for sending email without a privacy policy linked.

**Time estimate: 1-2 hours** (mostly copy-paste from a generator)

---

## Option A — Use a free generator (recommended, 20 min)

1. Go to [Termly](https://termly.io) or [iubenda](https://iubenda.com)
2. Termly is easier for a solo dev — click **Privacy Policy Generator**
3. Fill in:
   - Website URL: `https://laviestellaire.com`
   - Company name: your name or `Scheduler 2027`
   - Country: United States (California)
   - Data collected: Email address, name, usage data
   - Third parties: Resend (email), Supabase (database), Vercel (hosting)
4. Copy the generated HTML/text

---

## Option B — Simple custom policy

Create `src/app/privacy/page.tsx`:

```tsx
export default function PrivacyPage() {
    return (
        <div className="max-w-2xl mx-auto px-6 py-12 text-cyan-100/80 font-mono text-sm leading-relaxed">
            <h1 className="text-2xl font-black text-cyan-300 mb-8 uppercase tracking-widest">
                Privacy Policy
            </h1>
            <p className="mb-4"><strong>Last updated:</strong> September 13, 2026</p>

            <h2 className="text-lg font-bold text-cyan-400 mt-8 mb-3">What we collect</h2>
            <p className="mb-4">
                We collect your email address and name when you register. We store
                the calendar events you create. We do not sell your data.
            </p>

            <h2 className="text-lg font-bold text-cyan-400 mt-8 mb-3">How we use it</h2>
            <p className="mb-4">
                Your data is used solely to provide the Scheduler 2027 service —
                storing your calendar and sending you transactional emails
                (password resets, account notifications).
            </p>

            <h2 className="text-lg font-bold text-cyan-400 mt-8 mb-3">Third parties</h2>
            <p className="mb-4">
                We use <strong>Supabase</strong> (database hosting),
                <strong>Vercel</strong> (web hosting), and
                <strong>Resend</strong> (transactional email).
                Each has their own privacy policy.
            </p>

            <h2 className="text-lg font-bold text-cyan-400 mt-8 mb-3">Your rights</h2>
            <p className="mb-4">
                You can delete your account and all associated data at any time
                from Settings. For questions, email [your-email@domain.com].
            </p>

            <h2 className="text-lg font-bold text-cyan-400 mt-8 mb-3">Cookies</h2>
            <p className="mb-4">
                We use only a session cookie for authentication and localStorage
                for your theme and sound preferences. No tracking cookies.
            </p>
        </div>
    );
}
```

---

## Step 2 — Create Terms of Service

Create `src/app/terms/page.tsx` with similar structure covering:
- Acceptable use (no illegal activity, no spam)
- No warranty — service provided as-is
- Limitation of liability
- You can terminate accounts that violate terms
- Governing law: California, USA

---

## Step 3 — Link them from the footer

In `src/components/footer.tsx`, add links next to the About link:

```tsx
<Link href="/privacy" className="text-cyan-400/80 hover:text-cyan-300 transition">
    Privacy
</Link>
<span className="opacity-30">|</span>
<Link href="/terms" className="text-cyan-400/80 hover:text-cyan-300 transition">
    Terms
</Link>
```

---

## Step 4 — Link from the register form

Below the submit button in `src/components/register-form.tsx`:

```tsx
<p className="text-xs text-cyan-400/60 text-center mt-3">
    By signing up you agree to our{' '}
    <Link href="/terms" className="underline hover:text-cyan-300">Terms</Link>
    {' '}and{' '}
    <Link href="/privacy" className="underline hover:text-cyan-300">Privacy Policy</Link>.
</p>
```

