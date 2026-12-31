# 🤖 Cloudflare Turnstile CAPTCHA (~1 hr)

Protects register + forgot-password from scripted signups and email-bombing.
Turnstile is privacy-friendly (no creepy Google tracking), free, and works
great on serverless.

---

## Step 1 — Get Turnstile keys

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile** (left sidebar)
2. **Add Site** → name: `scheduler-2027` → domain: `laviestellaire.com`
3. Widget type: **Managed** (automatic challenge when suspicious)
4. Copy:
   - **Site Key** (public — goes in your frontend code)
   - **Secret Key** (private — goes in Vercel env vars)

---

## Step 2 — Add env vars

Local `.env`:
```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAAxxxxx
TURNSTILE_SECRET_KEY=0x4AAAAAAAxxxxx_secret
```

Vercel env vars — add both.

---

## Step 3 — Install the React widget

```bash
npm install react-turnstile
```

---

## Step 4 — Add to the register form

In `src/components/register-form.tsx`, add the Turnstile widget and pass the
token with the form submission:

```tsx
import Turnstile from 'react-turnstile';

// Inside your form state:
const [cfToken, setCfToken] = useState('');

// In the JSX (just above the submit button):
<Turnstile
  sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
  onVerify={(token) => setCfToken(token)}
  onExpire={() => setCfToken('')}
/>

// When submitting, include cfToken in the request body
```

---

## Step 5 — Verify on the server

In `src/app/api/auth/register/route.ts`, verify the token before anything else:

```ts
// At the top of the POST handler, after parsing the body:
const cfToken = body.cfToken as string | undefined;
if (!cfToken) {
    return NextResponse.json({ message: 'Missing CAPTCHA token' }, { status: 400 });
}

const verifyRes = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            secret: process.env.TURNSTILE_SECRET_KEY,
            response: cfToken,
        }),
    }
);
const verifyData = await verifyRes.json();
if (!verifyData.success) {
    return NextResponse.json({ message: 'CAPTCHA failed. Please try again.' }, { status: 403 });
}
```

Repeat for `forgot-password/route.ts`.

---

## Step 6 — Testing locally

Turnstile has test keys for local dev:
- Site key: `1x00000000000000000000AA` (always passes)
- Secret key: `1x0000000000000000000000000000000AA` (always passes)

Use these in `.env` locally; use the real keys in Vercel.

