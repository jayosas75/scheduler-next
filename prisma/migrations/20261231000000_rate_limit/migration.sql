-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");

-- Supabase exposes tables in "public" through its API unless RLS is on. The app
-- connects as the table's owner, which RLS doesn't restrict.
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
