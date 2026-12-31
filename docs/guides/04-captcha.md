# 🤖 Cloudflare Turnstile CAPTCHA (~10 min)

Protects register + forgot-password from scripted signups and email-bombing.
Turnstile is free and most people never have to click anything.

The code is written. It stays off until **both** keys below are set.

---

## Step 1 — Get the keys

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com), or create a
   free account. Your domain and DNS stay at Vercel.
2. Open **Turnstile** and add a widget:
   - Name: `scheduler-2027`
   - Hostname: `laviestellaire.com`
   - Mode: **Managed**
   - Pre-clearance: **No**
3. Copy the **Site Key** and the **Secret Key**.

## Step 2 — Add them to Vercel

**Settings → Environment Variables**, for **Production** only:

| Key | Value |
|---|---|
| `TURNSTILE_SITE_KEY` | The site key (public) |
| `TURNSTILE_SECRET_KEY` | The secret key. Mark it **Sensitive**, and never commit it |

They take effect on the next deploy.

## Step 3 — Check it on the live site

Open `/register` and `/forgot-password`. Each should show a Cloudflare box that
turns to "Success!". Then sign up with a test address.

If every attempt says "We couldn’t confirm you’re not a bot", look in the Vercel
logs for `[turnstile]`. `invalid-input-secret` means the secret key is wrong.

**To turn it off in a hurry:** delete either key in Vercel and redeploy.

---

## How it works

- `src/components/turnstile.tsx` shows the widget. The page passes it the site
  key, so changing keys doesn't need a code change.
- `src/lib/turnstile.ts` checks each token with Cloudflare. If Cloudflare can't
  be reached, the request is refused.
- `src/middleware.ts` allows Cloudflare's iframe in the Content-Security-Policy.

## Testing locally

Add [Cloudflare's test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
to `.env`:

```
TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

Use `2x0000000000000000000000000000000AA` as the secret to see a refusal. Remove
them before running `npm test`, because the sign-up and password reset tests
don't send a token.
