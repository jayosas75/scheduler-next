# ✉️ Email Verification Before First Login (~3-4 hrs)

Right now anyone can register with any email address (even one they don't own)
and immediately access `/calendar`. Email verification closes this gap.

---

## Overview

The flow mirrors what you already built for password reset:
1. On register → create a verification token → email the link
2. Route `/verify-email?token=xxx` → mark `emailVerified = now()` on the User
3. Middleware / calendar layout → gate behind `emailVerified IS NOT NULL`

You can reuse `PasswordResetToken` model + `src/lib/password-reset.ts` almost
verbatim since it's the same token pattern.

---

## Step 1 — Add email verification token model (reuse existing)

Good news: you already have `PasswordResetToken` which is a SHA-256 hashed,
expiring, one-time-use token. You can reuse the exact same model by adding a
`purpose` field to distinguish reset vs verify, OR just create a second
`EmailVerificationToken` model.

**Recommended: add `EmailVerificationToken` model to `prisma/schema.prisma`:**

```prisma
model EmailVerificationToken {
  id         String    @id @default(cuid())
  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash  String    @unique
  expiresAt  DateTime
  createdAt  DateTime  @default(now())

  @@index([userId])
  @@index([expiresAt])
}
```

Also add the reverse relation to `User`:
```prisma
emailVerificationTokens EmailVerificationToken[]
```

---

## Step 2 — Create migration

```bash
npx prisma migrate dev --name add_email_verification_token
```

This creates a new migration file. Push to prod via `git push` (your build
script will now auto-apply migrations).

---

## Step 3 — Add sendVerificationEmail to email.ts

```ts
export async function sendVerificationEmail(
    toEmail: string,
    verifyUrl: string,
): Promise<void> {
    const subject = 'Verify your Scheduler 2027 email';
    const text =
        `Welcome! Click the link below to verify your email and access your calendar.\n\n` +
        `Verify now:\n${verifyUrl}\n\n` +
        `This link expires in 24 hours. If you didn't sign up, ignore this.`;
    const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
  <h2 style="margin: 0 0 16px;">Verify your email</h2>
  <p style="margin: 0 0 24px;">Click below to verify your address and access Scheduler 2027:</p>
  <p><a href="${verifyUrl}" style="display: inline-block; padding: 10px 18px; background: #0ea5e9; color: white; border-radius: 6px; text-decoration: none; font-weight: 600;">Verify Email</a></p>
  <p style="font-size: 13px; color: #64748b; margin-top: 24px;">This link expires in 24 hours.</p>
</div>`.trim();
    await send({ to: toEmail, subject, html, text });
}
```

---

## Step 4 — Fire verification on register

In `register/route.ts`, after creating the user:

```ts
import { createPasswordResetToken } from '@/lib/password-reset'; // reuse logic

// Generate token (same as password reset)
const { rawToken } = await createVerificationToken(user.id); // see below
const verifyUrl = `${base}/verify-email?token=${rawToken}`;
sendVerificationEmail(email, verifyUrl).catch(console.error);
```

Create `src/lib/email-verification.ts` mirroring `src/lib/password-reset.ts`.

---

## Step 5 — Create /verify-email route

`src/app/verify-email/page.tsx` — reads the `?token` param, calls a server
action that validates + marks `emailVerified`.

---

## Step 6 — Gate the calendar

In `src/middleware.ts`, add to the route protection:

```ts
// After existing isLoggedIn check:
const emailVerified = req.auth?.user?.emailVerified;
if (isProtected && isLoggedIn && !emailVerified) {
    return NextResponse.redirect(new URL('/check-your-email', nextUrl));
}
```

Add a simple `/check-your-email` page that says "Check your inbox to verify
your email before accessing your calendar."

---

## Step 7 — Resend verification email (optional UX)

Add a button on `/check-your-email` that hits `/api/auth/resend-verification`
to fire a fresh token if the first email was lost.

