// Pure logic behind the segments modal's hour timeline. No React, so the
// add/move/resize rules can be unit-tested.
//
// Storage format: segments only store a start offset; each one runs until the
// next offset (or :60), and gaps are stored as `_FREE_` spacers. The editor
// works on blocks with explicit durations instead, and converts on save.

import type { Segment } from '@/types';

export const HOUR = 60;
export const STEP = 15;
export const QUARTERS = [0, 15, 30, 45];
const FREE = '_FREE_';

export interface Block {
    label: string;
    category: string;
    offset: number;
    duration: number;
}

export interface EditorSegment extends Block {
    id: number;
}

const end = (b: Block) => b.offset + b.duration;
const byOffset = (a: { offset: number }, b: { offset: number }) => a.offset - b.offset;
const nextId = (segs: EditorSegment[]) => Math.max(0, ...segs.map(s => s.id)) + 1;

/** Stored segments → blocks with durations, spacers dropped, in time order. */
export function toBlocks(segments: Segment[]): Block[] {
    const sorted = [...segments].sort(byOffset);
    return sorted
        .map((s, i) => ({
            label: s.label,
            category: s.category,
            offset: s.offset,
            duration: (sorted[i + 1]?.offset ?? HOUR) - s.offset,
        }))
        .filter(b => b.label !== FREE);
}

/** Blocks → stored segments, with `_FREE_` spacers filling every gap. */
export function toStoredSegments(blocks: Block[]): Segment[] {
    const stored: Segment[] = [];
    let cursor = 0;
    for (const b of [...blocks].sort(byOffset)) {
        if (b.offset > cursor) stored.push({ label: FREE, category: 'misc', offset: cursor });
        stored.push({ label: b.label, category: b.category, offset: b.offset });
        cursor = end(b);
    }
    if (cursor < HOUR) stored.push({ label: FREE, category: 'misc', offset: cursor });
    return stored;
}

/** True when [offset, offset + duration) is inside the hour and hits no block. */
export function isFree(offset: number, duration: number, blocks: Block[]): boolean {
    return offset >= 0
        && offset + duration <= HOUR
        && blocks.every(b => offset + duration <= b.offset || end(b) <= offset);
}

/** Minutes available from `offset` until the next block or the end of the hour. */
function roomAt(offset: number, blocks: Block[]): number {
    return Math.min(HOUR, ...blocks.filter(b => b.offset >= offset).map(b => b.offset)) - offset;
}

/** Quarter-hour slots nothing has claimed yet. */
export function freeQuarters(blocks: Block[]): number[] {
    return QUARTERS.filter(q => isFree(q, STEP, blocks));
}

/** Minutes of the hour covered by at least one block (overlaps count once). */
export function minutesUsed(blocks: Block[]): number {
    let used = 0;
    let cursor = 0;
    for (const b of [...blocks].sort(byOffset)) {
        used += Math.max(0, end(b) - Math.max(cursor, b.offset));
        cursor = Math.max(cursor, end(b));
    }
    return used;
}

/**
 * Starting state for the editor. With nothing to edit, offers one blank segment
 * filling the first open stretch of the hour.
 */
export function openEditor(initial: Segment[], occupied: Block[]): EditorSegment[] {
    const blocks = toBlocks(initial);
    if (blocks.length > 0) return blocks.map((b, i) => ({ ...b, id: i + 1 }));

    const start = freeQuarters(occupied)[0] ?? 0;
    return [{ id: 1, label: '', category: 'misc', offset: start, duration: roomAt(start, occupied) }];
}

/** Adds a blank 15-minute segment, or returns null if that slot is taken. */
export function addAt(segs: EditorSegment[], offset: number, occupied: Block[]): EditorSegment[] | null {
    if (!isFree(offset, STEP, [...segs, ...occupied])) return null;
    return [...segs, { id: nextId(segs), label: '', category: 'misc', offset, duration: STEP }].sort(byOffset);
}

/** Splits a segment in two on the 15-minute grid; the second half is blank. */
export function split(segs: EditorSegment[], id: number): EditorSegment[] | null {
    const target = segs.find(s => s.id === id);
    if (!target || target.duration < STEP * 2) return null;
    const first = Math.ceil(target.duration / 2 / STEP) * STEP;
    return [
        ...segs.map(s => (s.id === id ? { ...s, duration: first } : s)),
        {
            id: nextId(segs),
            label: '',
            category: 'misc',
            offset: target.offset + first,
            duration: target.duration - first,
        },
    ].sort(byOffset);
}

/** Moves a segment to a new start, shortening it if the opening is smaller. */
export function moveTo(segs: EditorSegment[], id: number, start: number, occupied: Block[]): EditorSegment[] | null {
    const others = [...segs.filter(s => s.id !== id), ...occupied];
    if (!isFree(start, STEP, others)) return null;
    const room = roomAt(start, others);
    return segs
        .map(s => (s.id === id ? { ...s, offset: start, duration: Math.min(s.duration, room) } : s))
        .sort(byOffset);
}

/**
 * Changes a segment's length. Later segments slide right only as far as they
 * must, skipping time owned by other events. Null if they can't all fit.
 */
export function resize(segs: EditorSegment[], id: number, duration: number, occupied: Block[]): EditorSegment[] | null {
    const target = segs.find(s => s.id === id);
    if (!target) return null;
    const before = segs.filter(s => s.offset < target.offset);
    if (!isFree(target.offset, duration, [...before, ...occupied])) return null;

    const placed = [...before, { ...target, duration }];
    let cursor = target.offset + duration;
    for (const s of segs.filter(s => s.id !== id && s.offset >= target.offset).sort(byOffset)) {
        let offset = Math.max(s.offset, cursor);
        for (const o of [...occupied].sort(byOffset)) {
            if (offset < end(o) && o.offset < offset + s.duration) offset = end(o);
        }
        if (offset + s.duration > HOUR) return null;
        placed.push({ ...s, offset });
        cursor = offset + s.duration;
    }
    return placed.sort(byOffset);
}

/** The first segment sitting on another event's time, if any. */
export function findConflict(segs: EditorSegment[], occupied: Block[]): EditorSegment | undefined {
    return segs.find(s => !isFree(s.offset, s.duration, occupied));
}
