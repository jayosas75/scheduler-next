import { addDays, addWeeks, addMonths, isBefore } from 'date-fns';
import type { Segment } from '@/types';

export type RecurrenceRule = 'daily' | 'weekly' | 'monthly' | null;

export interface RecurringEvent {
    id: string;
    title: string;
    description?: string | null;
    start: Date | string;
    end: Date | string;
    allDay: boolean;
    location?: string | null;
    details?: string | null;
    category: string;
    deleted: boolean;
    recurrenceRule?: RecurrenceRule;
    recurrenceEnd?: Date | string | null;
    excludedDates?: string | null;
    segments?: Segment[];
}

const HALF_DAY = 12 * 60 * 60 * 1000;

type StoredExclusions = Pick<RecurringEvent, 'description' | 'excludedDates'>;

/** Start times of the occurrences a series skips. */
function excludedTimes(event: StoredExclusions): string[] {
    return event.excludedDates ? JSON.parse(event.excludedDates) : [];
}

/** UTC dates to skip that older versions wrote into the description (EXCLUDE:2024-01-01,2024-01-02). */
function legacyExcludedDates(event: StoredExclusions): string[] {
    const list = event.description?.match(/EXCLUDE:([\d\-,]*)/)?.[1] ?? '';
    return list.split(',').filter(Boolean);
}

/**
 * The fields to store after skipping one more occurrence (`skip`) and/or moving
 * the whole series by `shift` ms. Older description entries are moved over too.
 */
export function updateExclusions(
    event: StoredExclusions & { start: Date | string },
    { skip, shift = 0 }: { skip?: string; shift?: number },
): { description: string | null; excludedDates: string | null } {
    const timeOfDay = new Date(event.start).toISOString().slice(10);
    const times = [...excludedTimes(event), ...legacyExcludedDates(event).map(date => date + timeOfDay)]
        .map(time => new Date(new Date(time).getTime() + shift).toISOString());
    if (skip) times.push(new Date(skip).toISOString());

    return {
        description: event.description?.replace(/\s*EXCLUDE:[\d\-,]*/, '') ?? null,
        excludedDates: times.length > 0 ? JSON.stringify([...new Set(times)]) : null,
    };
}

/** Splits an instance id (`seriesId_startIso`); one-off events have no `occurrence`. */
export function parseInstanceId(id: string): { id: string; occurrence?: string } {
    const [seriesId, occurrence] = id.split('_');
    return { id: seriesId, occurrence };
}

/**
 * Calculates the occurrence `count` steps after `date` based on the recurrence rule
 */
export function getNextOccurrence(date: Date, rule: RecurrenceRule, count = 1): Date | null {
    if (!rule) return null;

    switch (rule) {
        case 'daily':
            return addDays(date, count);
        case 'weekly':
            return addWeeks(date, count);
        case 'monthly':
            return addMonths(date, count);
        default:
            return null;
    }
}

/**
 * Expands a recurring event into virtual instances for a date range.
 * Returns an array of event instances that fall within rangeStart and rangeEnd.
 */
export function expandRecurringEvent(
    event: RecurringEvent,
    rangeStart: Date,
    rangeEnd: Date
): RecurringEvent[] {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);

    // If no recurrence rule, return the original event if it's in range
    if (!event.recurrenceRule) {
        if (isBefore(eventStart, rangeEnd) && !isBefore(eventStart, rangeStart)) {
            return [event];
        }
        return [];
    }

    const legacyDates = legacyExcludedDates(event);
    const skipped = excludedTimes(event).map(time => new Date(time).getTime());
    // Occurrences are about a day apart or more, so the nearest one is the one meant,
    // even if a clock change or another time zone moved it by an hour or so.
    const isExcluded = (start: Date) =>
        legacyDates.includes(start.toISOString().split('T')[0]) ||
        skipped.some(time => Math.abs(time - start.getTime()) < HALF_DAY);

    const instances: RecurringEvent[] = [];
    const duration = eventEnd.getTime() - eventStart.getTime();

    const recurrenceEndDate = event.recurrenceEnd
        ? new Date(event.recurrenceEnd)
        : addMonths(rangeEnd, 12);

    let currentStart = new Date(eventStart);

    // Iterate through occurrences
    let iterationCount = 0;
    const MAX_ITERATIONS = 1000;

    while (
        isBefore(currentStart, rangeEnd) &&
        isBefore(currentStart, recurrenceEndDate) &&
        iterationCount < MAX_ITERATIONS
    ) {
        iterationCount++;

        // If this occurrence is within or after rangeStart AND not excluded, add it
        if (!isBefore(currentStart, rangeStart) && !isExcluded(currentStart)) {
            const instanceEnd = new Date(currentStart.getTime() + duration);

            instances.push({
                ...event,
                id: `${event.id}_${currentStart.toISOString()}`,
                start: new Date(currentStart),
                end: instanceEnd,
            });
        }

        // Counted from the first occurrence, so a monthly event on the 31st is back
        // on the 31st after a shorter month.
        const nextOccurrence = getNextOccurrence(eventStart, event.recurrenceRule, iterationCount);
        if (!nextOccurrence) break;
        currentStart = nextOccurrence;
    }

    return instances;
}

/**
 * Expands multiple events (some may be recurring) into a flat list of instances.
 */
export function expandEvents(
    events: RecurringEvent[],
    rangeStart: Date,
    rangeEnd: Date
): RecurringEvent[] {
    const expanded: RecurringEvent[] = [];

    for (const event of events) {
        const instances = expandRecurringEvent(event, rangeStart, rangeEnd);
        expanded.push(...instances);
    }

    return expanded;
}
