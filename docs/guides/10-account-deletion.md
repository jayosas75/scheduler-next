# 🗑️ Account Deletion + Data Export (2-3 hrs)

Both are legally required (GDPR Article 17, CCPA). Your schema already has
`onDelete: Cascade` on all relations, so deleting a User row cascades to all
their Events, EventSegments, Sessions, Accounts, and PasswordResetTokens
automatically — the hard part is done.

---

## Part A — Account Deletion UI

### Step 1 — Create a settings page

Create `src/app/settings/page.tsx`:

```tsx
'use client';
import { useState } from 'react';
import { signOut } from 'next-auth/react';

export default function SettingsPage() {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = async () => {
        setDeleting(true);
        const res = await fetch('/api/account', { method: 'DELETE' });
        if (res.ok) {
            await signOut({ callbackUrl: '/' });
        } else {
            alert('Failed to delete account. Please try again.');
            setDeleting(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto px-6 py-12">
            <h1 className="text-2xl font-black text-cyan-300 mb-8 uppercase tracking-widest">
                Settings
            </h1>

            <section className="border border-red-500/30 rounded-xl p-6 bg-red-950/20">
                <h2 className="text-lg font-bold text-red-400 mb-3">Danger Zone</h2>
                <p className="text-sm text-cyan-100/60 mb-4">
                    Permanently delete your account and all calendar data.
                    This cannot be undone.
                </p>
                {!confirming ? (
                    <button
                        onClick={() => setConfirming(true)}
                        className="px-4 py-2 border border-red-500 text-red-400 rounded hover:bg-red-500/10 text-sm font-bold uppercase tracking-widest"
                    >
                        Delete My Account
                    </button>
                ) : (
                    <div className="space-y-3">
                        <p className="text-sm text-red-300 font-bold">
                            Are you absolutely sure? All your events will be deleted.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-4 py-2 bg-red-600 text-white rounded text-sm font-bold disabled:opacity-50"
                            >
                                {deleting ? 'Deleting...' : 'Yes, delete everything'}
                            </button>
                            <button
                                onClick={() => setConfirming(false)}
                                className="px-4 py-2 border border-cyan-500/30 text-cyan-400 rounded text-sm"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
```

### Step 2 — Create the delete API route

Create `src/app/api/account/route.ts`:

```ts
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { NextResponse } from 'next/server';

export async function DELETE() {
    const session = await auth();
    if (!session?.user?.email) {
        return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
    });
    if (!user) {
        return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    // Cascades to Event, EventSegment, Session, Account, PasswordResetToken
    await prisma.user.delete({ where: { id: user.id } });
    return NextResponse.json({ message: 'Account deleted' });
}
```

### Step 3 — Add Settings link to the calendar header

In `src/components/header.tsx`, add:

```tsx
<Link href="/settings" className="hover:text-cyan-300 transition">Settings</Link>
```

---

## Part B — Data Export ("Download my data")

You already have iCal export in the header. For a full data dump, add a
"Download my data" button in Settings that returns JSON:

```ts
// In src/app/api/account/route.ts, add a GET handler:
export async function GET() {
    const session = await auth();
    if (!session?.user?.email) {
        return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        include: { events: { include: { segments: true } } },
    });
    if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });

    // Strip sensitive fields
    const { password, ...safeUser } = user;
    return new Response(JSON.stringify(safeUser, null, 2), {
        headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': 'attachment; filename="my-scheduler-data.json"',
        },
    });
}
```

