'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { addMinutes, format } from 'date-fns';
import { Mic, Plus, SquareSplitHorizontal, Trash2, X } from 'lucide-react';
import { clsx } from 'clsx';
import { CATEGORIES, CategoryKey, Segment, RecurrenceRule } from '@/types';
import {
    HOUR, QUARTERS, STEP,
    addAt, findConflict, freeQuarters, minutesUsed, moveTo, openEditor, resize, split, toStoredSegments,
    type Block, type EditorSegment,
} from '@/lib/segment-editor';

interface SegmentsModalProps {
    /** The hour being edited (only its time of day matters). */
    hour: Date;
    isEditing: boolean;
    /** Time in this hour that already belongs to other events. */
    occupied: Block[];
    onClose: () => void;
    onSave: (segments: Segment[], recurrenceRule?: RecurrenceRule, recurrenceEnd?: Date | null, details?: string) => Promise<void>;
    initialSegments: Segment[];
    initialRecurrenceRule?: RecurrenceRule;
    initialRecurrenceEnd?: Date | null;
    initialDetails?: string;
}

const LENGTHS = [
    { value: 15, label: '15m' },
    { value: 30, label: '30m' },
    { value: 45, label: '45m' },
    { value: 60, label: '1h' },
];

const hexFor = (category: string) => (CATEGORIES[category as CategoryKey] ?? CATEGORIES.misc).hex;
const pct = (minutes: number) => `${(minutes / HOUR) * 100}%`;

const fieldLabel = 'block mb-2 text-xs font-bold uppercase tracking-widest text-cyan-400';
// 16px on phones (in px: the root font size is fluid) so iOS doesn't zoom on focus.
const field = 'w-full rounded-lg border border-cyan-500/30 bg-black px-3 py-2 text-[16px] sm:text-sm text-cyan-100 outline-none focus:border-cyan-400 placeholder:text-cyan-100/40';

/**
 * Mounted only while open, so each opening starts from fresh state.
 */
export default function SegmentsModal({
    hour, isEditing, occupied, onClose, onSave,
    initialSegments, initialRecurrenceRule = null, initialRecurrenceEnd = null, initialDetails = '',
}: SegmentsModalProps) {
    const [segments, setSegments] = useState<EditorSegment[]>(() => openEditor(initialSegments, occupied));
    const [selectedId, setSelectedId] = useState(segments[0].id);
    const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>(initialRecurrenceRule);
    // datetime-local wants local wall-clock time; toISOString() would shift it to UTC.
    const [recurrenceEnd, setRecurrenceEnd] = useState(
        initialRecurrenceEnd ? format(initialRecurrenceEnd, "yyyy-MM-dd'T'HH:mm") : '',
    );
    const [details, setDetails] = useState(initialDetails);
    const [listening, setListening] = useState(false);
    const [saving, setSaving] = useState(false);

    const dialogRef = useRef<HTMLDialogElement>(null);
    const labelRef = useRef<HTMLInputElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    // Layout when a drag began. Resizing always starts from it, so dragging back
    // also returns any segments that were pushed along the way.
    const dragStart = useRef<EditorSegment[] | null>(null);

    // Skipped on touch, where focusing would pop the keyboard over the timeline.
    const focusLabel = () => {
        if (window.matchMedia('(pointer: fine)').matches) labelRef.current?.focus();
    };

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        focusLabel();
        return () => dialog?.close(); // hands focus back to the button that opened it
    }, []);

    const selected = segments.find(s => s.id === selectedId) ?? segments[0];
    const openSlots = freeQuarters([...segments, ...occupied]);
    const conflict = findConflict(segments, occupied);
    const planned = segments.reduce((sum, s) => sum + s.duration, 0);
    const free = HOUR - minutesUsed([...segments, ...occupied]);
    const clock = (minute: number) => format(addMinutes(hour, minute), 'h:mm');

    const update = (id: number, patch: Partial<Pick<Block, 'label' | 'category'>>) =>
        setSegments(prev => prev.map(s => (s.id === id ? { ...s, ...patch } : s)));

    /** Applies a layout containing one new segment and selects it for typing. */
    const applyNew = (next: EditorSegment[] | null) => {
        if (!next) return;
        setSegments(next);
        setSelectedId(Math.max(...next.map(s => s.id)));
        focusLabel();
    };

    const removeSelected = () => {
        const index = segments.indexOf(selected);
        const rest = segments.filter(s => s !== selected);
        setSegments(rest);
        setSelectedId(rest[Math.max(0, index - 1)].id);
    };

    const handleDragResize = (e: React.PointerEvent, seg: EditorSegment) => {
        const bar = barRef.current;
        if (!dragStart.current || !bar) return;
        const rect = bar.getBoundingClientRect();
        const minute = ((e.clientX - rect.left) / rect.width) * HOUR;
        const duration = Math.max(STEP, Math.round((minute - seg.offset) / STEP) * STEP);
        const next = resize(dragStart.current, seg.id, duration, occupied);
        if (next) setSegments(next);
    };

    const dictate = () => {
        // @ts-expect-error - SpeechRecognition is a non-standard, vendor-prefixed Web API not in lib.dom types
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert('Voice recognition is not supported in this browser.');
            return;
        }

        const id = selected.id;
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        recognition.onstart = () => setListening(true);
        recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
            const transcript = event.results[0][0].transcript;
            setSegments(prev => prev.map(s => (s.id === id ? { ...s, label: `${s.label} ${transcript}`.trim() } : s)));
        };
        recognition.onerror = (event: { error: string }) => {
            console.error('Speech recognition error:', event.error);
            setListening(false);
        };
        recognition.onend = () => setListening(false);
        recognition.start();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || conflict) return;
        setSaving(true);
        await onSave(toStoredSegments(segments), recurrenceRule, recurrenceEnd ? new Date(recurrenceEnd) : null, details.trim());
        setSaving(false); // still mounted only if the save failed
    };

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="segments-modal-title"
            onCancel={(e) => { e.preventDefault(); onClose(); }}
            className="glow m-auto flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-cyan-500/40 bg-black p-0 text-cyan-100 [color-scheme:dark] backdrop:bg-black/80 backdrop:backdrop-blur-sm motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-200"
        >
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
                <header className="flex items-center justify-between gap-4 px-5 pt-5 pb-4">
                    <h3 id="segments-modal-title" className="text-lg font-black uppercase tracking-widest text-cyan-400">
                        {isEditing ? 'Edit' : 'Plan'} {format(hour, 'h:mm a')}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="-m-2 rounded-lg p-2 text-cyan-400/70 transition-colors hover:bg-cyan-500/10 hover:text-cyan-400"
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="min-h-0 space-y-6 overflow-y-auto overscroll-contain px-5 pb-5">
                    {/* Hour timeline */}
                    <section aria-label="Hour timeline">
                        <div className="relative mb-1.5 h-4 font-mono text-[11px] leading-4 tabular-nums text-cyan-100/60" aria-hidden="true">
                            {[...QUARTERS, HOUR].map(q => (
                                <span
                                    key={q}
                                    className={clsx('absolute', q === HOUR ? '-translate-x-full' : q > 0 && '-translate-x-1/2')}
                                    style={{ left: pct(q) }}
                                >
                                    {clock(q)}
                                </span>
                            ))}
                        </div>
                        <div
                            ref={barRef}
                            data-testid="hour-timeline"
                            className="relative h-20 rounded-lg border border-cyan-500/30 bg-cyan-500/5"
                        >
                            {openSlots.map(q => (
                                <button
                                    key={`open-${q}`}
                                    type="button"
                                    onClick={() => applyNew(addAt(segments, q, occupied))}
                                    aria-label={`Add segment at ${clock(q)}`}
                                    className="group absolute inset-y-0 p-1"
                                    style={{ left: pct(q), width: pct(STEP) }}
                                >
                                    <span className="flex h-full items-center justify-center rounded-md border border-dashed border-cyan-500/30 text-cyan-400/60 transition-colors group-hover:border-cyan-400 group-hover:bg-cyan-500/10 group-hover:text-cyan-400">
                                        <Plus size={18} />
                                    </span>
                                </button>
                            ))}

                            {occupied.map((b, i) => (
                                <div
                                    key={`busy-${i}`}
                                    className="absolute inset-y-0 p-1"
                                    style={{ left: pct(b.offset), width: pct(b.duration) }}
                                    title={`Already booked: ${b.label || 'Untitled'}`}
                                >
                                    <div
                                        className="flex h-full items-end overflow-hidden rounded-md px-2 py-1.5 text-[11px] text-cyan-100/60"
                                        style={{ background: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.10) 0 4px, transparent 4px 9px)' }}
                                    >
                                        <span className="truncate">{b.label || 'Untitled'}</span>
                                    </div>
                                </div>
                            ))}

                            {segments.map(s => {
                                const hex = hexFor(s.category);
                                const isSelected = s.id === selected.id;
                                return (
                                    <div key={s.id} className="absolute inset-y-0 p-1" style={{ left: pct(s.offset), width: pct(s.duration) }}>
                                        <button
                                            type="button"
                                            onClick={() => { setSelectedId(s.id); focusLabel(); }}
                                            aria-pressed={isSelected}
                                            aria-label={`${s.label || 'Untitled'}, ${clock(s.offset)}, ${s.duration} minutes`}
                                            className="flex h-full w-full flex-col justify-between overflow-hidden rounded-md px-2 py-1.5 text-left transition-colors"
                                            style={{
                                                color: hex,
                                                background: `${hex}${isSelected ? '40' : '1f'}`,
                                                boxShadow: isSelected ? `inset 0 0 0 2px ${hex}` : `inset 0 0 0 1px ${hex}59`,
                                            }}
                                        >
                                            <span className="w-full truncate font-orbitron text-xs font-bold">{s.label || 'Untitled'}</span>
                                            <span className="font-mono text-[11px] tabular-nums">{s.duration}m</span>
                                        </button>
                                        {/* Drag to resize. Pointer-only: the Length buttons do the same from the keyboard. */}
                                        <span
                                            aria-hidden="true"
                                            data-testid="resize-handle"
                                            onPointerDown={(e) => {
                                                e.currentTarget.setPointerCapture(e.pointerId);
                                                dragStart.current = segments;
                                                setSelectedId(s.id);
                                            }}
                                            onPointerMove={(e) => handleDragResize(e, s)}
                                            onLostPointerCapture={() => { dragStart.current = null; }}
                                            className="absolute inset-y-1 right-1 flex w-5 cursor-ew-resize touch-none items-center justify-center"
                                        >
                                            <span className="h-6 w-1 rounded-full" style={{ background: hex }} />
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        {conflict ? (
                            <p role="alert" className="mt-2 text-sm text-red-400">
                                {conflict.label || 'Untitled'} overlaps another event in this hour. Pick a different start or length.
                            </p>
                        ) : occupied.length > 0 && (
                            <p className="mt-2 text-xs text-cyan-100/60">Striped time belongs to another event.</p>
                        )}
                    </section>

                    {/* Selected segment */}
                    <section aria-label="Selected segment" className="space-y-4">
                        <div>
                            <label htmlFor="segment-label" className={fieldLabel}>Activity</label>
                            <div className="flex gap-2">
                                <input
                                    id="segment-label"
                                    ref={labelRef}
                                    value={selected.label}
                                    onChange={(e) => update(selected.id, { label: e.target.value })}
                                    maxLength={100}
                                    placeholder="What are you doing?"
                                    autoComplete="off"
                                    className={field}
                                />
                                <button
                                    type="button"
                                    onClick={dictate}
                                    aria-label="Dictate activity"
                                    className={clsx(
                                        'shrink-0 rounded-lg border px-3 transition-colors',
                                        listening
                                            ? 'animate-pulse border-cyan-400 bg-cyan-500/20 text-cyan-300'
                                            : 'border-cyan-500/30 text-cyan-400/70 hover:bg-cyan-500/10 hover:text-cyan-400',
                                    )}
                                >
                                    <Mic size={18} />
                                </button>
                            </div>
                        </div>

                        <ChipGroup
                            name="segment-category"
                            legend="Category"
                            value={selected.category}
                            onChange={(category) => update(selected.id, { category })}
                            className="flex flex-wrap"
                            options={Object.entries(CATEGORIES).map(([value, c]) => ({ value, label: c.label, hex: c.hex }))}
                        />

                        <div className="grid gap-4 sm:grid-cols-2">
                            <ChipGroup
                                name="segment-start"
                                legend="Starts"
                                value={selected.offset}
                                onChange={(start) => setSegments(prev => moveTo(prev, selected.id, start, occupied) ?? prev)}
                                className="grid grid-cols-4"
                                options={QUARTERS.map(q => ({
                                    value: q,
                                    label: clock(q),
                                    disabled: !moveTo(segments, selected.id, q, occupied),
                                }))}
                            />
                            <ChipGroup
                                name="segment-length"
                                legend="Length"
                                value={selected.duration}
                                onChange={(duration) => setSegments(prev => resize(prev, selected.id, duration, occupied) ?? prev)}
                                className="grid grid-cols-4"
                                options={LENGTHS.map(l => ({
                                    ...l,
                                    disabled: !resize(segments, selected.id, l.value, occupied),
                                }))}
                            />
                        </div>

                        <div className="flex gap-5 text-sm">
                            <button
                                type="button"
                                onClick={() => applyNew(split(segments, selected.id))}
                                disabled={selected.duration < STEP * 2}
                                className="flex items-center gap-1.5 py-1 text-cyan-400 transition-colors hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <SquareSplitHorizontal size={16} /> Split in two
                            </button>
                            {segments.length > 1 && (
                                <button
                                    type="button"
                                    onClick={removeSelected}
                                    className="flex items-center gap-1.5 py-1 text-red-400 transition-colors hover:text-red-300"
                                >
                                    <Trash2 size={16} /> Remove
                                </button>
                            )}
                        </div>
                    </section>

                    {/* Applies to the whole hour */}
                    <section className="space-y-4 border-t border-cyan-500/20 pt-5">
                        <div className="grid gap-4 sm:grid-cols-2" data-testid="recurrence-selector">
                            <div>
                                <label htmlFor="recurrence-rule" className={fieldLabel}>Repeat</label>
                                <select
                                    id="recurrence-rule"
                                    value={recurrenceRule || ''}
                                    onChange={(e) => setRecurrenceRule(e.target.value as RecurrenceRule || null)}
                                    className={field}
                                    data-testid="recurrence-rule-select"
                                >
                                    <option value="">Does not repeat</option>
                                    <option value="daily">Daily</option>
                                    <option value="weekly">Weekly</option>
                                    <option value="monthly">Monthly</option>
                                </select>
                            </div>
                            {recurrenceRule && (
                                <div>
                                    <label htmlFor="recurrence-end" className={fieldLabel}>Until (optional)</label>
                                    <input
                                        id="recurrence-end"
                                        type="datetime-local"
                                        value={recurrenceEnd}
                                        onChange={(e) => setRecurrenceEnd(e.target.value)}
                                        className={field}
                                        data-testid="recurrence-end-input"
                                    />
                                </div>
                            )}
                        </div>

                        <div>
                            <label htmlFor="event-details" className={fieldLabel}>Details</label>
                            <textarea
                                id="event-details"
                                value={details}
                                onChange={(e) => setDetails(e.target.value)}
                                rows={2}
                                maxLength={1000}
                                placeholder="Location, what to bring, links, prep notes"
                                className={clsx(field, 'resize-none')}
                                data-testid="event-details-input"
                            />
                        </div>
                    </section>
                </div>

                <footer className="flex items-center justify-between gap-4 border-t border-cyan-500/20 px-5 py-4">
                    <p className="font-mono text-xs tabular-nums text-cyan-100/70" aria-live="polite">
                        {planned}m planned{free > 0 && <>, {free}m free</>}
                    </p>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-cyan-500/30 px-4 py-2 text-sm font-bold text-cyan-400 transition-colors hover:bg-cyan-500/10"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving || !!conflict}
                            className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-bold text-black transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving ? 'Saving…' : 'Save'}
                        </button>
                    </div>
                </footer>
            </form>
        </dialog>
    );
}

interface ChipGroupProps<T extends string | number> {
    name: string;
    legend: string;
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: string; disabled?: boolean; hex?: string }[];
    className: string;
}

/** Radio buttons drawn as chips, so arrow keys and screen readers work natively. */
function ChipGroup<T extends string | number>({ name, legend, value, onChange, options, className }: ChipGroupProps<T>) {
    return (
        <fieldset>
            <legend className={fieldLabel}>{legend}</legend>
            <div className={clsx('gap-1.5', className)}>
                {options.map(o => (
                    <label
                        key={o.value}
                        className={clsx(
                            'relative flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-2.5 text-sm tabular-nums transition-colors',
                            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-cyan-300',
                            o.value === value
                                ? 'border-cyan-400 bg-cyan-500/20 font-bold text-cyan-100'
                                : 'border-cyan-500/25 text-cyan-100/75',
                            o.disabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer hover:border-cyan-400',
                        )}
                    >
                        <input
                            type="radio"
                            name={name}
                            className="sr-only"
                            checked={o.value === value}
                            disabled={o.disabled}
                            onChange={() => onChange(o.value)}
                        />
                        {o.hex && <span className="size-2.5 rounded-full" style={{ background: o.hex }} />}
                        {o.label}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
