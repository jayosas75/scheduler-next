'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import { format, addDays, addMinutes, startOfWeek, eachHourOfInterval, isSameDay, isToday as isDateToday } from 'date-fns';
import { clsx } from 'clsx';
import type { Event as PrismaEvent } from '@prisma/client';
import { ChevronLeft, ChevronRight, Trash2, Pencil, CirclePlus, Repeat, CalendarDays } from 'lucide-react';
import { CATEGORIES, CategoryKey, Segment, RecurrenceRule } from '@/types';
import Legend from './legend';
import InspirationQuote from './inspiration-quote';
import SegmentsModal from './segments-modal';
import RepeatScopeDialog, { type RepeatScope, type ScopeOption } from './repeat-scope-dialog';
import { generateEventTitle, generateDaySummary } from '@/lib/calendar';
import { expandEvents, parseInstanceId, updateExclusions, type RecurringEvent } from '@/lib/recurrence-utils';
import { getSegmentState } from '@/lib/segment-state';
import { freeQuarters, toBlocks, type Block } from '@/lib/segment-editor';
import { Share2 } from 'lucide-react';
import { playSound } from '@/lib/sound';
import FlipDate from './flip-date';
import EndOfNight from './end-of-night';

interface Event extends Omit<PrismaEvent, 'recurrenceRule' | 'recurrenceEnd' | 'start' | 'end'> {
    start: Date | string;
    end: Date | string;
    segments?: Segment[];
    recurrenceRule?: string | null;
    recurrenceEnd?: Date | string | null;
}

/** An event's segments; events without any (e.g. imports) count as one full hour. */
function eventSegments(event: { title: string; category: string; segments?: Segment[] }): Segment[] {
    return event.segments && event.segments.length > 0
        ? event.segments
        : [{ label: event.title, category: event.category || 'misc', offset: 0 }];
}

const oneDayOption = (occurrence: string): ScopeOption => ({
    scope: 'one', label: 'Only this day', detail: format(new Date(occurrence), 'EEEE, MMM d'),
});
const allDaysOption = (event: Event): ScopeOption => ({
    scope: 'all', label: 'All days', detail: `Every ${{ daily: 'day', weekly: 'week', monthly: 'month' }[event.recurrenceRule ?? ''] ?? 'day'}, past days included`,
});

interface ScopeQuestion {
    title: string;
    message: string;
    options: ScopeOption[];
    danger?: boolean;
    onAnswer: (scope: RepeatScope | null) => void;
}

interface DailyViewProps {
    events: Event[];
    initialDate?: Date;
}

export default function DailyView({ events: initialEvents, initialDate = new Date() }: DailyViewProps) {
    const [currentDate, setCurrentDate] = useState(initialDate);
    const [selectedDay, setSelectedDay] = useState(initialDate.getDay()); // Default to the correct current weekday (0-6)
    const [events, setEvents] = useState<Event[]>(initialEvents);
    const [modalOpen, setModalOpen] = useState(false);
    const [activeHour, setActiveHour] = useState<Date | null>(null);
    const [activeSegments, setActiveSegments] = useState<Segment[]>([]);
    const [activeEventId, setActiveEventId] = useState<string | null>(null);
    const [activeRecurrenceRule, setActiveRecurrenceRule] = useState<RecurrenceRule>(null);
    const [activeRecurrenceEnd, setActiveRecurrenceEnd] = useState<Date | null>(null);
    const [activeDetails, setActiveDetails] = useState<string>('');

    const [scopeQuestion, setScopeQuestion] = useState<ScopeQuestion | null>(null);

    // Drag & Drop state
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [dragOverHour, setDragOverHour] = useState<number | null>(null);

    // Auto-scroll: bring the current hour near the top of the grid on load.
    const scrollRef = useRef<HTMLDivElement>(null);
    const currentHourRef = useRef<HTMLDivElement>(null);
    // Trailing space below the final hour so the current hour can sit near the
    // top (often 0 — see the measure effect). `ready` gates the scroll until
    // that space has been measured and applied.
    const [bottomSpacer, setBottomSpacer] = useState(0);
    const [scrollReady, setScrollReady] = useState(false);

    // Live Hour Progress state
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        // Update current time every 15 seconds for smooth progress
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 15000);
        return () => clearInterval(timer);
    }, []);

    // Add only as much trailing space as the current hour actually needs to
    // reach the top — no fixed buffer, so there's minimal dead space (e.g.
    // early-morning hours need none, since plenty of hours sit below them).
    useEffect(() => {
        const container = scrollRef.current;
        const row = currentHourRef.current;
        if (!container || !row) return;
        const gap = 12; // small "near top" offset, matches the scroll effect
        const rowTop =
            row.getBoundingClientRect().top -
            container.getBoundingClientRect().top +
            container.scrollTop;
        // Extra space needed beyond the natural content (rows + sign-off art).
        const needed = rowTop - gap + container.clientHeight - container.scrollHeight;
        setBottomSpacer(Math.max(0, needed));
        setScrollReady(true);
    }, []);

    // Once the trailing space is applied, scroll the current hour near the top.
    useEffect(() => {
        if (!scrollReady) return;
        const container = scrollRef.current;
        const row = currentHourRef.current;
        if (!container || !row) return;
        const top =
            row.getBoundingClientRect().top -
            container.getBoundingClientRect().top +
            container.scrollTop -
            12; // small gap above so it reads as "near top", not flush
        container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, [scrollReady]);

    // The server seeds only the current week; fetch the full event set so
    // navigating to any week shows its one-off events and Export All covers everything.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch('/api/events');
                if (res.status === 401) {
                    alert("Your session has expired. Please sign in again.");
                    await signOut({ callbackUrl: '/login' });
                    return;
                }
                if (!res.ok) return;
                const data = await res.json();
                if (!cancelled) setEvents(data);
            } catch (err) {
                console.error('Failed to load events:', err);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    const weekStart = startOfWeek(currentDate);
    const daysArr = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Generate 24 hours
    const hours = eachHourOfInterval({
        start: new Date(2024, 0, 1, 0, 0),
        end: new Date(2024, 0, 1, 23, 0),
    });

    const selectedDate = daysArr[selectedDay];

    // Live Hour Progress derived values
    const viewingToday = isDateToday(selectedDate);
    const currentHour = currentTime.getHours();
    const currentMinute = currentTime.getMinutes();
    const progressPercent = (currentMinute / 60) * 100;

    // Determine if an event is past/active/future within the current hour
    const getEventTimeState = (event: { start: Date | string; segments?: Segment[] }): 'past' | 'active' | 'future' => {
        if (!viewingToday) return 'future'; // Not today, no dimming
        const eventStart = new Date(event.start);
        if (eventStart.getHours() !== currentHour) return 'future';

        // Window of real activity within the hour. Segments partition the hour;
        // the event is "done" once its last non-_FREE_ segment ends (a trailing
        // _FREE_ spacer doesn't keep it active), so finished segments stop pulsing.
        let firstOffset = eventStart.getMinutes();
        let eventEndMinute = 60;
        if (event.segments && event.segments.length > 0) {
            const sorted = [...event.segments].sort((a, b) => a.offset - b.offset);
            let firstReal: number | null = null;
            let lastRealEnd: number | null = null;
            sorted.forEach((s, i) => {
                const next = i < sorted.length - 1 ? sorted[i + 1].offset : 60;
                if (s.label !== '_FREE_') {
                    if (firstReal === null) firstReal = s.offset;
                    lastRealEnd = next;
                }
            });
            if (firstReal !== null && lastRealEnd !== null) {
                firstOffset = firstReal;
                eventEndMinute = lastRealEnd;
            }
        }

        if (currentMinute >= eventEndMinute) return 'past';
        if (currentMinute >= firstOffset) return 'active';
        return 'future';
    };

    // Filter events for selected day (including segments and expanded recurring instances)
    const expandedEvents = expandEvents(events as unknown as RecurringEvent[], weekStart, addDays(weekStart, 7));
    const dayEvents = expandedEvents.filter(event =>
        isSameDay(new Date(event.start), selectedDate) && !event.deleted
    );

    // Time the open modal can't use: other events in the same hour.
    const occupied: Block[] = activeHour
        ? dayEvents
            .filter(e => e.id !== activeEventId && new Date(e.start).getHours() === activeHour.getHours())
            .flatMap(e => toBlocks(eventSegments(e)))
        : [];

    const goToPreviousWeek = () => { playSound('click'); setCurrentDate(addDays(currentDate, -7)); };
    const goToNextWeek = () => { playSound('click'); setCurrentDate(addDays(currentDate, 7)); };
    const goToToday = () => {
        playSound('click');
        const today = new Date();
        setCurrentDate(today);
        setSelectedDay(today.getDay());
    };

    const openSegmentsModal = (hour: Date, existingSegments: Segment[] = [], eventId: string | null = null, recurrenceRule: RecurrenceRule = null, recurrenceEnd: Date | null = null, details: string = '') => {
        playSound('open');
        setActiveHour(hour);
        setActiveSegments(existingSegments);
        setActiveEventId(eventId);
        setActiveRecurrenceRule(recurrenceRule);
        setActiveRecurrenceEnd(recurrenceEnd);
        setActiveDetails(details);
        setModalOpen(true);
    };

    /** Asks which days of a repeating event a change is for. Null means never mind. */
    const askScope = (question: Omit<ScopeQuestion, 'onAnswer'>) =>
        new Promise<RepeatScope | null>(resolve => setScopeQuestion({
            ...question,
            onAnswer: scope => { setScopeQuestion(null); resolve(scope); },
        }));

    /** Sends a change to the API. Resolves to the reply, or null once the person has been told it failed. */
    const send = async (method: 'POST' | 'PATCH' | 'DELETE', payload: Record<string, unknown>) => {
        try {
            const res = method === 'DELETE'
                ? await fetch(`/api/events?id=${payload.id}`, { method })
                : await fetch('/api/events', {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            if (res.ok) return await res.json();

            if (res.status === 401) {
                // Stale/orphaned session (e.g. user row removed after a DB reset):
                // the JWT is still valid but no longer maps to a user. Clear it and re-auth.
                alert("Your session has expired. Please sign in again.");
                await signOut({ callbackUrl: '/login' });
                return null;
            }
            const errorData = await res.json().catch(() => ({}));
            console.error("Event change failed:", method, res.status, errorData);
            playSound('error');
            alert(`That change wasn't saved: ${errorData.message || res.statusText}`);
        } catch (error) {
            console.error("Event change failed:", method, error);
            playSound('error');
            alert("Couldn't reach the server, so that change wasn't saved. Please try again.");
        }
        return null;
    };

    /** Swaps in the server's version of an event. */
    const replaceEvent = (updated: Event) =>
        setEvents(prev => prev.map(e => (e.id === updated.id ? updated : e)));

    /** Creates an event in place of one day of a series, or with `following`, that day and all later ones. */
    const replaceOccurrence = async (series: Event, occurrence: string, event: Record<string, unknown>, following = false) => {
        const created = await send('POST', { ...event, replaces: { id: series.id, occurrence, following } });
        if (!created) return false;
        // Same change the server just made to the series
        setEvents(prev => [
            ...prev.map(e => (e.id === series.id
                ? { ...e, ...updateExclusions(e, { skip: following ? undefined : occurrence }), ...(following && { recurrenceEnd: occurrence }) }
                : e)),
            created,
        ]);
        return true;
    };

    const handleSaveSegments = async (segments: Segment[], recurrenceRule?: RecurrenceRule, recurrenceEnd?: Date | null, details?: string) => {
        if (!activeHour) return;

        // Combine selectedDate with activeHour time
        const start = new Date(selectedDate);
        start.setHours(activeHour.getHours());
        start.setMinutes(activeHour.getMinutes());

        const end = new Date(start);
        end.setHours(start.getHours() + 1);

        const realSegments = segments.filter(s => s.label !== '_FREE_');
        const content = {
            title: generateEventTitle(segments),
            description: `Segments: ${realSegments.map(s => s.label).join(', ')}`,
            category: realSegments[0].category,
            details: details || null,
            segments: segments,
        };
        const time = { start: start.toISOString(), end: end.toISOString() };
        const repeat = {
            recurrenceRule: recurrenceRule || null,
            recurrenceEnd: recurrenceRule && recurrenceEnd ? recurrenceEnd.toISOString() : null,
        };

        const { id, occurrence } = parseInstanceId(activeEventId ?? '');
        const series = occurrence ? events.find(e => e.id === id) : undefined;

        let saved = false;
        if (series && occurrence) {
            const ruleChanged = repeat.recurrenceRule !== series.recurrenceRule;
            const endChanged = repeat.recurrenceEnd !== (series.recurrenceEnd ? new Date(series.recurrenceEnd).toISOString() : null);
            const scope = await askScope({
                title: 'Save changes',
                ...(ruleChanged
                    // A new pattern counted from the first day could skip the day being
                    // edited, or fill in the past. So it starts here instead.
                    ? {
                        message: 'You changed how this event repeats, so the change starts on this day.',
                        options: [{ scope: 'following', label: 'This day and later', detail: 'Earlier days stay as they are' }],
                    }
                    : endChanged
                        ? {
                            message: 'You changed when this event stops repeating, so the change is for every day.',
                            options: [allDaysOption(series)],
                        }
                        : { message: `“${series.title}” repeats. Which days should change?`, options: [oneDayOption(occurrence), allDaysOption(series)] }),
            });
            if (!scope) return; // back to the editor, nothing lost

            const isFirstDay = new Date(series.start).getTime() === start.getTime();
            if (scope === 'one') {
                saved = await replaceOccurrence(series, occurrence, { ...content, ...time, recurrenceRule: null, recurrenceEnd: null });
            } else if (scope === 'following' && !isFirstDay) {
                saved = await replaceOccurrence(series, occurrence, { ...content, ...time, ...repeat }, true);
            } else {
                const updated = await send('PATCH', { id: series.id, ...content, ...repeat });
                if (updated) replaceEvent(updated);
                saved = !!updated;
            }
        } else if (activeEventId) {
            const updated = await send('PATCH', { id: activeEventId, ...content, ...time, ...repeat });
            if (updated) replaceEvent(updated);
            saved = !!updated;
        } else {
            const created = await send('POST', { ...content, ...time, ...repeat });
            if (created) setEvents(prev => [...prev, created]);
            saved = !!created;
        }

        // On failure the editor stays open with everything still in it
        if (saved) {
            playSound('save');
            setModalOpen(false);
        }
    };

    const handleDeleteEvent = async (instanceId: string) => {
        const { id, occurrence } = parseInstanceId(instanceId);
        const event = events.find(e => e.id === id);
        if (!event) return;

        let scope: RepeatScope | null = 'all';
        if (occurrence) {
            scope = await askScope({
                title: 'Delete event',
                message: `“${event.title}” repeats. Which days should be deleted?`,
                options: [oneDayOption(occurrence), allDaysOption(event)],
                danger: true,
            });
            if (!scope) return;
        }
        playSound('delete');

        if (scope === 'one') {
            const updated = await send('PATCH', { id, skip: occurrence });
            if (updated) replaceEvent(updated);
            return;
        }

        // Optimistic: gone at once, and only this event comes back if it fails
        setEvents(prev => prev.filter(e => e.id !== id));
        if (!await send('DELETE', { id })) setEvents(prev => [...prev, event]);
    };

    // --- Drag & Drop Handlers ---

    const handleDragStart = (e: React.DragEvent, eventId: string) => {
        playSound('pickup');
        setDraggingId(eventId);
        e.dataTransfer.effectAllowed = 'move';
        // Store ID as text for cross-component compat
        e.dataTransfer.setData('text/plain', eventId);
    };

    const handleDragEnd = () => {
        setDraggingId(null);
        setDragOverHour(null);
    };

    const handleDragOver = (e: React.DragEvent, hourNum: number) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOverHour(hourNum);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        // Only clear if leaving the row entirely (not entering a child)
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setDragOverHour(null);
        }
    };

    const handleDrop = async (e: React.DragEvent, targetHour: Date) => {
        e.preventDefault();
        const eventId = draggingId;
        setDragOverHour(null);
        setDraggingId(null);

        if (!eventId) return;

        const { id, occurrence } = parseInstanceId(eventId);
        const event = events.find(ev => ev.id === id);
        if (!event) return;

        const duration = new Date(event.end).getTime() - new Date(event.start).getTime();
        const moveTo = (day: Date | string) => {
            const start = new Date(day);
            start.setHours(targetHour.getHours(), 0, 0, 0);
            return { start: start.toISOString(), end: new Date(start.getTime() + duration).toISOString() };
        };

        // Don't do anything if dropped on the same hour
        const oldStart = new Date(occurrence ?? event.start);
        if (oldStart.getHours() === targetHour.getHours() && isSameDay(oldStart, selectedDate)) return;

        if (occurrence) {
            const scope = await askScope({
                title: 'Move event',
                message: `“${event.title}” repeats. Which days should move to ${format(targetHour, 'h:mm a')}?`,
                options: [oneDayOption(occurrence), allDaysOption(event)],
            });
            if (!scope) return;
            playSound('drop');

            if (scope === 'one') {
                const { title, description, allDay, location, details, category, segments } = event;
                await replaceOccurrence(event, occurrence, {
                    title, allDay, location, details, category, segments,
                    description: updateExclusions({ description, start: event.start }, {}).description,
                    ...moveTo(selectedDate),
                    recurrenceRule: null,
                    recurrenceEnd: null,
                });
            } else {
                const updated = await send('PATCH', { id, ...moveTo(event.start) });
                if (updated) replaceEvent(updated);
            }
            return;
        }

        playSound('drop');

        // Optimistic: moves at once, and only this event goes back if it fails
        const moved = moveTo(selectedDate);
        replaceEvent({ ...event, ...moved });
        if (!await send('PATCH', { id, ...moved })) replaceEvent(event);
    };

    const handleShare = () => {
        playSound('click');
        const summary = generateDaySummary(selectedDate, dayEvents);
        navigator.clipboard.writeText(summary).then(() => {
            alert('✓ Day summary copied to clipboard!\n\nReady for neural broadcast.');
        }).catch(err => {
            console.error('Failed to copy: ', err);
            alert('✗ Error jacking into clipboard.');
        });
    };

    // One designated color per weekday (Sun → Sat). Aligned to the six neon
    // theme accents plus a glowing white, for seven distinct day colors.
    const dayColors = [
        // Sun — Cyber Cyan
        { activeBg: 'bg-[#00ffff]', activeText: 'text-black', activeBorder: 'border-[#00ffff]', shadow: 'shadow-[0_0_15px_rgba(0,255,255,0.45)]', inactiveText: 'text-[#00ffff]', inactiveBorder: 'border-[#00ffff]/30', hoverBg: 'hover:bg-[#00ffff]/10' },
        // Mon — Matrix Green
        { activeBg: 'bg-[#00ff9c]', activeText: 'text-black', activeBorder: 'border-[#00ff9c]', shadow: 'shadow-[0_0_15px_rgba(0,255,156,0.45)]', inactiveText: 'text-[#00ff9c]', inactiveBorder: 'border-[#00ff9c]/30', hoverBg: 'hover:bg-[#00ff9c]/10' },
        // Tue — Tokyo Pink
        { activeBg: 'bg-[#ff2e88]', activeText: 'text-black', activeBorder: 'border-[#ff2e88]', shadow: 'shadow-[0_0_15px_rgba(255,46,136,0.45)]', inactiveText: 'text-[#ff2e88]', inactiveBorder: 'border-[#ff2e88]/30', hoverBg: 'hover:bg-[#ff2e88]/10' },
        // Wed — Cyberpunk Yellow
        { activeBg: 'bg-[#fcee0a]', activeText: 'text-black', activeBorder: 'border-[#fcee0a]', shadow: 'shadow-[0_0_15px_rgba(252,238,10,0.45)]', inactiveText: 'text-[#fcee0a]', inactiveBorder: 'border-[#fcee0a]/30', hoverBg: 'hover:bg-[#fcee0a]/10' },
        // Thu — Synth Purple
        { activeBg: 'bg-[#b026ff]', activeText: 'text-white', activeBorder: 'border-[#b026ff]', shadow: 'shadow-[0_0_15px_rgba(176,38,255,0.45)]', inactiveText: 'text-[#b026ff]', inactiveBorder: 'border-[#b026ff]/30', hoverBg: 'hover:bg-[#b026ff]/10' },
        // Fri — Blood Orange
        { activeBg: 'bg-[#ff5e1a]', activeText: 'text-black', activeBorder: 'border-[#ff5e1a]', shadow: 'shadow-[0_0_15px_rgba(255,94,26,0.45)]', inactiveText: 'text-[#ff5e1a]', inactiveBorder: 'border-[#ff5e1a]/30', hoverBg: 'hover:bg-[#ff5e1a]/10' },
        // Sat — Glow White
        { activeBg: 'bg-white', activeText: 'text-black', activeBorder: 'border-white', shadow: 'shadow-[0_0_18px_rgba(255,255,255,0.6)]', inactiveText: 'text-white', inactiveBorder: 'border-white/40', hoverBg: 'hover:bg-white/10' },
    ];

    const getColor = (idx: number) => dayColors[idx % dayColors.length];

    return (
        <div className="flex flex-col min-h-full bg-transparent p-4 lg:p-6">
            {/* Legend & Intro */}
            <Legend />

            {/* Daily inspiration / system transmission */}
            <InspirationQuote />

            {/* Week Navigation */}
            <div className={clsx(
                "grid grid-cols-[1fr_auto_1fr] items-center mb-4 border bg-black/80 rounded-2xl p-4 glow transition-colors duration-500",
                getColor(selectedDay).inactiveBorder
            )}>
                {/* Left controls */}
                <div className="flex items-center gap-1 justify-self-start">
                    <button onClick={goToToday} className={clsx("p-2 transition-colors", getColor(selectedDay).inactiveText, getColor(selectedDay).hoverBg.replace('bg-', 'text-'))} title="Jump to Today">
                        <CalendarDays className="w-6 h-6 border rounded-lg border-current" />
                    </button>
                    <button onClick={goToPreviousWeek} className={clsx("p-2 transition-colors", getColor(selectedDay).inactiveText, getColor(selectedDay).hoverBg.replace('bg-', 'text-'))} title="Previous week">
                        <ChevronLeft className="w-6 h-6 border rounded-lg border-current" />
                    </button>
                </div>

                {/* Centered Temporal Range + flip clock */}
                <div className="text-center px-4">
                    <h2 className="text-sm font-black uppercase tracking-[0.3em] text-white mb-2">Temporal Range</h2>
                    <FlipDate start={weekStart} end={addDays(weekStart, 6)} />
                </div>

                {/* Right controls */}
                <div className="flex items-center gap-2 justify-self-end">
                    <button onClick={goToNextWeek} className={clsx("p-2 transition-colors", getColor(selectedDay).inactiveText, getColor(selectedDay).hoverBg.replace('bg-', 'text-'))} title="Next week">
                        <ChevronRight className="w-6 h-6 border rounded-lg border-current" />
                    </button>
                    <button
                        onClick={handleShare}
                        className="p-2 text-cyan-400 hover:text-cyan-300 transition-colors"
                        title="Share Day Summary"
                    >
                        <Share2 className="w-6 h-6 border border-cyan-500/20 rounded-lg hover:bg-cyan-500/10" />
                    </button>
                </div>
            </div>

            {/* Day Tabs — sticky just below the site header so the active day stays in view while scrolling the schedule */}
            <nav className="sticky top-16 z-30 flex overflow-x-auto gap-1.5 mb-4 no-scrollbar bg-black/85 backdrop-blur-md -mx-4 lg:-mx-6 px-4 lg:px-6 py-2 border-b border-white/5">
                {daysArr.map((day, idx) => {
                    const c = getColor(idx);
                    return (
                        <button
                            key={day.toISOString()}
                            onClick={() => { playSound('click'); setSelectedDay(idx); }}
                            className={clsx(
                                'flex-1 min-w-[58px] px-2 py-1.5 rounded-lg text-center transition-all duration-300 border',
                                selectedDay === idx
                                    ? `${c.activeBg} ${c.activeText} ${c.activeBorder} ${c.shadow}`
                                    : `bg-black/60 ${c.inactiveText} ${c.inactiveBorder} ${c.hoverBg}`
                            )}
                        >
                            <div className="text-[9px] font-black uppercase tracking-widest font-orbitron">{dayNames[idx]}</div>
                            <div className="text-sm font-mono font-bold leading-tight mt-0.5">{format(day, 'd')}</div>
                        </button>
                    );
                })}
            </nav>

            {/* Schedule View */}
            <div ref={scrollRef} className={clsx(
                "neon-scroll flex-1 bg-black/60 border rounded-3xl glow scanlines overflow-y-auto h-[65vh] max-h-[650px] transition-colors duration-500",
                getColor(selectedDay).inactiveBorder
            )}>
                {hours.map(hour => {
                    const hourNum = hour.getHours();
                    const hourEvents = dayEvents.filter(e => new Date(e.start).getHours() === hourNum);

                    const hourBlocks = hourEvents.flatMap(e => toBlocks(eventSegments(e)));

                    // Calculate dominant category
                    const categoryDurations: Record<string, number> = {};
                    hourBlocks.forEach(b => {
                        categoryDurations[b.category] = (categoryDurations[b.category] || 0) + b.duration;
                    });

                    let dominantCategory = 'misc';
                    let maxDuration = -1;
                    Object.entries(categoryDurations).forEach(([cat, dur]) => {
                        if (dur > maxDuration) {
                            maxDuration = dur;
                            dominantCategory = cat;
                        }
                    });

                    // If no events, default to misc/cyan
                    if (hourEvents.length === 0) dominantCategory = 'health'; // Use health (cyan) as default "empty" or just keep default styling

                    const catConfig = CATEGORIES[dominantCategory as CategoryKey];
                    const timeColorClass = hourEvents.length > 0 ? catConfig.text : 'text-cyan-400';
                    const shadowColor = hourEvents.length > 0 ? (catConfig.hex) : 'rgba(34,211,238,0.5)';

                    return (
                        <div
                            key={hour.toISOString()}
                            ref={hourNum === currentHour ? currentHourRef : null}
                            className={clsx(
                                'group border-b border-cyan-500/10 transition-all duration-200 relative overflow-hidden min-h-[88px]',
                                dragOverHour === hourNum && draggingId
                                    ? 'bg-cyan-500/15 ring-1 ring-cyan-400/60 ring-inset shadow-[inset_0_0_12px_rgba(var(--accent-rgb),0.15)]'
                                    : 'hover:bg-cyan-500/5',
                                viewingToday && hourNum === currentHour && 'hour-progress-active'
                            )}
                            onDragOver={(e) => handleDragOver(e, hourNum)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, hour)}
                        >
                            {/* Live Hour Progress Overlay + Scanline */}
                            {viewingToday && hourNum === currentHour && (
                                <>
                                    {/* Progress sweep - fills from top */}
                                    <div
                                        className="absolute inset-x-0 top-0 pointer-events-none z-[1] transition-all duration-[15s] ease-linear"
                                        style={{
                                            height: `${progressPercent}%`,
                                            background: 'linear-gradient(to bottom, rgba(var(--accent-rgb), 0.06) 0%, rgba(var(--accent-rgb), 0.03) 70%, rgba(var(--accent-rgb), 0.08) 100%)',
                                        }}
                                    />
                                    {/* Scanline - the "now" marker */}
                                    <div
                                        className="absolute inset-x-0 h-[2px] pointer-events-none z-[2] scanline-now transition-all duration-[15s] ease-linear"
                                        style={{
                                            top: `${progressPercent}%`,
                                            background: 'linear-gradient(90deg, transparent 0%, rgba(var(--accent-rgb), 0.3) 10%, rgba(var(--accent-rgb), 1) 30%, rgba(255, 255, 255, 1) 50%, rgba(var(--accent-rgb), 1) 70%, rgba(var(--accent-rgb), 0.3) 90%, transparent 100%)',
                                        }}
                                    />
                                </>
                            )}

                            <div className="flex px-4 py-4 gap-4 items-start relative z-[3]">
                                <div className={clsx(
                                    "w-20 text-sm font-bold tracking-tight pt-1 whitespace-nowrap font-mono transition-colors duration-300",
                                    timeColorClass,
                                    viewingToday && hourNum === currentHour && 'time-label-active'
                                )}
                                    style={{
                                        filter: `drop-shadow(0 0 5px ${shadowColor})`
                                    }}
                                >
                                    {format(hour, 'hh:mm a')}
                                </div>

                                <div className="flex-1 flex flex-col gap-2">
                                    {hourEvents.length > 0 ? (
                                        hourEvents.map(event => {
                                            // One block per segment; gaps are left out.
                                            const segmentRows = toBlocks(eventSegments(event));

                                            return (
                                                <div
                                                    key={event.id}
                                                    className={clsx(
                                                        'relative animate-in slide-in-from-left-2 duration-300',
                                                        'cursor-grab active:cursor-grabbing',
                                                        draggingId === event.id
                                                            ? 'opacity-40 scale-95'
                                                            : 'opacity-100',
                                                    )}
                                                    draggable
                                                    onDragStart={(e) => handleDragStart(e, event.id)}
                                                    onDragEnd={handleDragEnd}
                                                    title="Drag to reschedule"
                                                >
                                                    <div className={clsx(
                                                        'rounded-lg p-1.5 bg-black/40 border border-cyan-500/30 relative overflow-hidden',
                                                        viewingToday && hourNum === currentHour && getEventTimeState(event) === 'active' && 'event-active',
                                                    )}>
                                                        <div className="flex justify-between items-start gap-2">
                                                            <div className="flex-1 min-w-0 flex flex-col gap-1">
                                                                {segmentRows.map((s, si) => {
                                                                    const cat = CATEGORIES[s.category as CategoryKey] ?? CATEGORIES.misc;
                                                                    const segTime = format(addMinutes(new Date(event.start), s.offset), 'hh:mm a');
                                                                    // Per-segment past/active/future state — only when viewing today's
                                                                    // current hour, so a finished segment dims while later ones stay lit.
                                                                    const segState = (viewingToday && hourNum === currentHour)
                                                                        ? getSegmentState(currentMinute, s.offset, s.offset + s.duration)
                                                                        : 'future';
                                                                    // Block height ∝ the segment's share of the hour: 96px = 60 min,
                                                                    // 24px = 15 min (also the floor, so text always fits).
                                                                    const blockHeight = Math.max(24, (s.duration / 60) * 96);
                                                                    return (
                                                                        <div
                                                                            key={si}
                                                                            className={clsx(
                                                                                'relative flex items-center gap-2 rounded-md pl-2.5 pr-2 overflow-hidden transition-all duration-500',
                                                                                segState === 'past' && 'segment-past',
                                                                                segState === 'active' && 'segment-active',
                                                                            )}
                                                                            style={{
                                                                                height: blockHeight,
                                                                                background: `linear-gradient(90deg, ${cat.hex}2b 0%, ${cat.hex}12 55%, ${cat.hex}00 100%)`,
                                                                                boxShadow: `inset 3px 0 0 0 ${cat.hex}`,
                                                                            }}
                                                                            title={`${segTime} · ${s.label || 'Untitled'} · ${s.duration}m`}
                                                                        >
                                                                            <span className="font-mono text-[10px] tabular-nums text-white/55 shrink-0 w-[58px]">{segTime}</span>
                                                                            <span
                                                                                className="flex-1 min-w-0 text-xs font-black uppercase tracking-wider font-orbitron truncate"
                                                                                style={{ color: cat.hex, textShadow: `0 0 6px ${cat.hex}66` }}
                                                                            >
                                                                                {s.label || 'Untitled'}
                                                                            </span>
                                                                            <span
                                                                                className="shrink-0 text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded"
                                                                                style={{ color: cat.hex, background: `${cat.hex}1f` }}
                                                                            >
                                                                                {s.duration}m
                                                                            </span>
                                                                        </div>
                                                                    );
                                                                })}
                                                                {event.details && (
                                                                    <p className="text-[11px] text-cyan-100/55 leading-snug mt-1 whitespace-pre-wrap break-words">
                                                                        {event.details}
                                                                    </p>
                                                                )}
                                                            </div>

                                                            <div className="flex items-center gap-1 shrink-0">
                                                                {event.recurrenceRule && (
                                                                    <span title={`Repeats ${event.recurrenceRule}`}>
                                                                        <Repeat size={14} className="text-cyan-400/70" data-testid="recurring-indicator" />
                                                                    </span>
                                                                )}
                                                                <button
                                                                    onClick={() => openSegmentsModal(
                                                                        hour,
                                                                        eventSegments(event),
                                                                        event.id,
                                                                        event.recurrenceRule as RecurrenceRule,
                                                                        event.recurrenceEnd ? new Date(event.recurrenceEnd) : null,
                                                                        event.details || ''
                                                                    )}
                                                                    className="text-cyan-400/50 hover:text-cyan-400 transition-colors p-0.5"
                                                                    title="Edit Subroutine"
                                                                >
                                                                    <Pencil size={16} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteEvent(event.id)}
                                                                    className="text-red-400/50 hover:text-red-400 transition-colors p-0.5"
                                                                    title="Delete Subroutine"
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : null}
                                </div>

                                {/* Only show Add button if the hour has an open slot */}
                                {freeQuarters(hourBlocks).length > 0 && (
                                        <button
                                            onClick={() => openSegmentsModal(hour, [], null)}
                                            className={clsx(
                                                "transition-all duration-300 px-2 self-center hover:scale-110 active:scale-95 group-hover:block text-cyan-400"
                                            )}
                                            title="Add Segments"
                                        >
                                            <CirclePlus size={24} />
                                        </button>
                                    )}
                            </div>
                        </div>
                    );
                })}
                {/* End-of-night sign-off, then only as much trailing space as the
                    current hour needs to reach the top (often zero). */}
                <EndOfNight />
                <div aria-hidden="true" style={{ height: bottomSpacer }} />
            </div>

            {/* Modal */}
            {modalOpen && activeHour && (
                <SegmentsModal
                    hour={activeHour}
                    isEditing={activeEventId !== null}
                    occupied={occupied}
                    onClose={() => setModalOpen(false)}
                    onSave={handleSaveSegments}
                    initialSegments={activeSegments}
                    initialRecurrenceRule={activeRecurrenceRule}
                    initialRecurrenceEnd={activeRecurrenceEnd}
                    initialDetails={activeDetails}
                />
            )}
            {scopeQuestion && <RepeatScopeDialog {...scopeQuestion} />}
        </div>
    );
}
