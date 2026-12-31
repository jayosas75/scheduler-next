# 🐘 Supabase Setup Guide

This covers baselining the production DB for `prisma migrate`, and backups.

---

## Part A — Baseline prod DB for Prisma Migrate ✅ Done 2026-12-30

**Why:** The build script runs `prisma migrate deploy` before every deploy. If
prod has no migration record, that fails with `P3005`, because the tables
already exist. Recording `0_init` as applied fixes that. It only has to be done
once per database, so you'd only need this again for a new one.

### Which connection string to use

Use the **Session pooler** string (port `5432`) for `DIRECT_URL`:

```
postgresql://postgres.[project-ref]:[password]@aws-[n]-[region].pooler.supabase.com:5432/postgres
```

Don't use the direct one (`db.[project-ref].supabase.co`). It is IPv6-only on
the Free plan and [Vercel is IPv4-only](https://supabase.com/docs/guides/platform/ipv4-address),
so the deploy would fail. `DATABASE_URL` uses the **Transaction pooler** string
(port `6543`) with `?pgbouncer=true` on the end.

### Commands

Check that the tables match first. This only reads, and should print
"No difference detected":

```bash
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
```

Then record the migration and check it:

```bash
npx prisma migrate resolve --applied 0_init
npx prisma migrate status
```

Both read `DATABASE_URL` and `DIRECT_URL` from the environment. Your `.env`
points at the local database, so set both to the prod values for these commands.

From then on, each push applies any new migrations to prod automatically.

---

## Part B — Backups

### Free plan: there are no automatic backups

Supabase [includes daily backups from the Pro plan up](https://supabase.com/docs/guides/platform/backups).
On Free, export the data yourself, and always do it before a risky deploy:

```bash
# pg_dump must be at least as new as the server's Postgres version
pg_dump "[session pooler string]" > ~/scheduler-backups/backup-$(date +%Y-%m-%d).sql
```

Backups hold users' emails and password hashes. Keep them private and never in
this repo.

### Pro plan ($25/mo)

Daily backups, kept for 7 days, and the project is never paused. Point-in-Time
Recovery is a separate paid add-on.

**Free projects can be paused after about a week of low activity**, which takes
sign-in down until you restore them. That happened in December 2026.

---

## Part C — Supabase Row Level Security (RLS)

RLS ensures that even if someone bypasses your app, they can't read another
user's data directly via the Supabase API.

1. Go to Supabase → **Table Editor → [table name] → RLS Policies**
2. For every table that has a `userId` column (`Event`, `EventSegment`), add:

**Policy: Users can only see their own rows**
```sql
-- Enable RLS on the table first
ALTER TABLE "Event" ENABLE ROW LEVEL SECURITY;

-- Policy
CREATE POLICY "Users see own events" ON "Event"
  FOR ALL USING (auth.uid()::text = "userId");
```

**Note:** Since you're using Prisma + NextAuth (not Supabase Auth), `auth.uid()`
won't match your user IDs directly. Your app already enforces user isolation
at the API layer (every query filters by `userId`). RLS is defense-in-depth —
skip it for now unless you're concerned about the Supabase dashboard being
accessed by others.

