
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSchema, patchSchema } from "@/lib/event-schema";
import { updateExclusions } from "@/lib/recurrence-utils";

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json(
                { message: "Session expired. Please sign in again." },
                { status: 401 }
            );
        }

        const body = await req.json();
        const data = createSchema.parse(body);

        const eventData: Prisma.EventUncheckedCreateInput = {
            title: data.title,
            description: data.description,
            start: new Date(data.start),
            end: new Date(data.end),
            allDay: data.allDay || false,
            location: data.location,
            details: data.details,
            category: data.category || 'misc',
            recurrenceRule: data.recurrenceRule || null,
            recurrenceEnd: data.recurrenceEnd ? new Date(data.recurrenceEnd) : null,
            userId: user.id,
        };

        if (data.segments && data.segments.length > 0) {
            eventData.segments = {
                create: data.segments.map((s) => ({
                    offset: s.offset,
                    label: s.label,
                    category: s.category,
                }))
            };
        }

        const { replaces } = data;
        // One transaction, so a day can't end up duplicated or missing.
        const event = await prisma.$transaction(async (tx) => {
            if (replaces) {
                const series = await tx.event.findFirst({
                    where: { id: replaces.id, userId: user.id, recurrenceRule: { not: null } },
                });
                if (!series) return null;

                const { following, occurrence } = replaces;
                const exclusions = updateExclusions(series, { skip: following ? undefined : occurrence });
                await tx.event.update({
                    where: { id: series.id },
                    data: { ...exclusions, ...(following && { recurrenceEnd: new Date(occurrence) }) },
                });
                // Days already skipped or changed on their own must stay out of the new series too.
                if (following) eventData.excludedDates = exclusions.excludedDates;
            }
            return tx.event.create({ data: eventData, include: { segments: true } });
        });

        if (!event) {
            return NextResponse.json({ message: "Event not found" }, { status: 404 });
        }

        return NextResponse.json(event, { status: 201 });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { message: "Invalid input", errors: error.issues },
                { status: 400 }
            );
        }
        console.error("Event Creation Error:", error);
        return NextResponse.json(
            { message: "Failed to create event" },
            { status: 500 }
        );
    }
}

export async function GET() {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json(
                { message: "Session expired. Please sign in again." },
                { status: 401 }
            );
        }

        const events = await prisma.event.findMany({
            where: { userId: user.id },
            include: { segments: true },
            orderBy: { start: 'asc' },
        });

        return NextResponse.json(events);
    } catch (error) {
        console.error("Fetch Events Error:", error);
        return NextResponse.json(
            { message: "Failed to fetch events" },
            { status: 500 }
        );
    }
}

export async function DELETE(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json(
                { message: "Session expired. Please sign in again." },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');

        // Bulk delete: wipe every event for this user. Scoped to userId so a
        // user can only ever clear their own data; EventSegment rows cascade.
        if (searchParams.get('all') === 'true') {
            const result = await prisma.event.deleteMany({
                where: { userId: user.id },
            });
            return NextResponse.json({ message: "All events deleted", count: result.count });
        }

        if (!id) {
            return NextResponse.json({ message: "Missing event id" }, { status: 400 });
        }

        // Verify the event belongs to this user before deleting
        const existing = await prisma.event.findFirst({
            where: { id, userId: user.id },
        });

        if (!existing) {
            return NextResponse.json({ message: "Event not found" }, { status: 404 });
        }

        await prisma.event.delete({
            where: { id },
        });

        return NextResponse.json({ message: "Event deleted" });
    } catch (error) {
        console.error("Delete Event Error:", error);
        return NextResponse.json(
            { message: "Failed to delete event" },
            { status: 500 }
        );
    }
}

export async function PATCH(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json(
                { message: "Session expired. Please sign in again." },
                { status: 401 }
            );
        }

        const body = await req.json();
        const data = patchSchema.parse(body);

        // Verify the event belongs to this user before updating
        const existing = await prisma.event.findFirst({
            where: { id: data.id, userId: user.id },
        });

        if (!existing) {
            return NextResponse.json({ message: "Event not found" }, { status: 404 });
        }

        const changes: Prisma.EventUpdateInput = {};
        if (existing.recurrenceRule) {
            // Moving a series moves its end date and skipped days with it, so the
            // same days stay in and out.
            const shift = data.start ? new Date(data.start).getTime() - existing.start.getTime() : 0;
            Object.assign(changes, updateExclusions(existing, { skip: data.skip, shift }));
            if (existing.recurrenceEnd) changes.recurrenceEnd = new Date(existing.recurrenceEnd.getTime() + shift);
        }

        const updated = await prisma.event.update({
            where: { id: data.id },
            data: {
                ...changes,
                // Prisma leaves a column alone when its value is undefined
                title: data.title,
                details: data.details,
                category: data.category,
                start: data.start && new Date(data.start),
                end: data.end && new Date(data.end),
                ...(data.description !== undefined && { description: data.description }),
                ...(data.recurrenceRule !== undefined && { recurrenceRule: data.recurrenceRule }),
                ...(data.recurrenceEnd !== undefined && {
                    recurrenceEnd: data.recurrenceEnd && new Date(data.recurrenceEnd),
                }),
                segments: data.segments && { deleteMany: {}, create: data.segments },
            },
            include: { segments: true },
        });

        return NextResponse.json(updated);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { message: "Invalid input", errors: error.issues },
                { status: 400 }
            );
        }
        console.error("Patch Event Error:", error);
        return NextResponse.json(
            { message: "Failed to update event" },
            { status: 500 }
        );
    }
}
