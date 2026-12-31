import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic'; // never serve a cached response

export async function GET() {
    const start = Date.now();
    try {
        await prisma.$queryRaw`SELECT 1`;
        return NextResponse.json({
            status: 'ok',
            db: 'connected',
            latencyMs: Date.now() - start,
            ts: new Date().toISOString(),
        });
    } catch (err) {
        console.error('[health] DB check failed:', err);
        return NextResponse.json(
            { status: 'error', db: 'unreachable', ts: new Date().toISOString() },
            { status: 503 }
        );
    }
}
