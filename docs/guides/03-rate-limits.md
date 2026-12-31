# ⚡ Rate limits

Repeated attempts are counted in the `RateLimit` table of the main database, so
every server shares the same counts and a restart doesn't clear them. There is
nothing to set up: the table is created by a migration when the site deploys.

| Action | Limit |
|---|---|
| Sign in | 10 a minute and 50 an hour per IP address |
| Sign in through the API directly | also 10 every 5 minutes per IP address |
| Sign up | 5 an hour per IP address |
| Ask for a reset link | 5 an hour per IP address, 3 an hour per email address |
| Use a reset link | 10 an hour per IP address |

The limits are set where each one is used. Search for `rateLimit(` in `src`.

## How it works

- `src/lib/rate-limit.ts` adds one to a count in a single database statement, so
  simultaneous requests can't slip past the limit together.
- A window starts at the first attempt and ends after the time above.
- Keys are hashed with `AUTH_SECRET`, so the table holds no IP or email addresses.
- Finished windows are deleted when a new one starts.
- If counting fails, the request is let through and `[rate-limit]` appears in the
  Vercel logs.

## If someone is locked out

They can wait for the time above. To clear every count at once, run this in
Supabase's SQL Editor:

```sql
DELETE FROM "RateLimit";
```

## Why not Upstash?

Upstash would keep these counts off the main database. That's worth another
look if bot traffic ever slows the site down.
