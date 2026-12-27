// Unit tests for the hour-timeline rules behind the segments modal: what can be
// added, moved and resized, and that saving round-trips the stored format.

import {
    addAt, findConflict, freeQuarters, minutesUsed, moveTo, openEditor,
    resize, split, toBlocks, toStoredSegments, type Block, type EditorSegment,
} from '../src/lib/segment-editor';

console.log('🧪 Testing segment editor...\n');

let passed = 0;
let failed = 0;
function assertEqual(actual: unknown, expected: unknown, msg: string) {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a === e) { console.log(`✅ PASS: ${msg}`); passed++; }
    else         { console.error(`❌ FAIL: ${msg}\n   expected ${e}\n   got      ${a}`); failed++; }
}

const seg = (id: number, offset: number, duration: number): EditorSegment =>
    ({ id, label: `s${id}`, category: 'work', offset, duration });
const busy = (offset: number, duration: number): Block =>
    ({ label: 'busy', category: 'admin', offset, duration });
// Compact view of a layout: [id, start, length]
const layout = (segs: EditorSegment[] | null) => segs && segs.map(s => [s.id, s.offset, s.duration]);

// --- Stored format ---
const stored = [
    { label: '_FREE_', category: 'misc', offset: 0 },
    { label: 'Gym', category: 'health', offset: 15 },
    { label: '_FREE_', category: 'misc', offset: 30 },
    { label: 'Read', category: 'growth', offset: 45 },
];
assertEqual(toBlocks(stored).map(b => [b.label, b.offset, b.duration]), [['Gym', 15, 15], ['Read', 45, 15]], 'spacers are dropped but still end the segment before them');
assertEqual(toStoredSegments(toBlocks(stored)), stored, 'gaps survive a load → save round trip');
assertEqual(toBlocks([...stored].reverse()), toBlocks(stored), 'stored order does not matter');
assertEqual(toStoredSegments([seg(1, 0, 60)]).length, 1, 'a full hour needs no spacers');

// --- Opening ---
assertEqual(layout(openEditor([], [])), [[1, 0, 60]], 'empty hour → one blank segment filling it');
assertEqual(layout(openEditor([], [busy(0, 15)])), [[1, 15, 45]], 'partly booked hour → starts after what is booked');
assertEqual(layout(openEditor([], [busy(15, 15)])), [[1, 0, 15]], 'blank segment stops at the next booking');

// --- Adding ---
assertEqual(freeQuarters([seg(1, 0, 15), busy(30, 15)]), [15, 45], 'open slots exclude own segments and other events');
assertEqual(layout(addAt([seg(1, 0, 15)], 45, [])), [[1, 0, 15], [2, 45, 15]], 'add into a chosen slot leaves the gap');
assertEqual(addAt([seg(1, 0, 60)], 15, []), null, 'cannot add on top of a segment');
assertEqual(addAt([seg(1, 0, 15)], 30, [busy(30, 30)]), null, 'cannot add on top of another event');

// --- Splitting ---
assertEqual(layout(split([seg(1, 0, 60)], 1)), [[1, 0, 30], [2, 30, 30]], 'split 60 → 30 + 30');
assertEqual(layout(split([seg(1, 15, 45)], 1)), [[1, 15, 30], [2, 45, 15]], 'split 45 stays on the 15-minute grid');
assertEqual(split([seg(1, 0, 15)], 1), null, 'cannot split 15 minutes');

// --- Moving ---
assertEqual(layout(moveTo([seg(1, 0, 15), seg(2, 15, 15)], 1, 45, [])), [[2, 15, 15], [1, 45, 15]], 'moving past a neighbour reorders');
assertEqual(layout(moveTo([seg(1, 0, 60)], 1, 30, [])), [[1, 30, 30]], 'moving shortens to fit the hour');
assertEqual(moveTo([seg(1, 0, 15), seg(2, 15, 15)], 1, 15, []), null, 'cannot move onto a neighbour');
assertEqual(layout(moveTo([seg(1, 15, 45)], 1, 30, [busy(15, 15)])), [[1, 30, 30]], 'a double-booked segment can always be moved clear');

// --- Resizing ---
assertEqual(layout(resize([seg(1, 0, 15), seg(2, 15, 15)], 1, 45, [])), [[1, 0, 45], [2, 45, 15]], 'growing pushes the next segment right');
assertEqual(layout(resize([seg(1, 0, 15), seg(2, 45, 15)], 1, 30, [])), [[1, 0, 30], [2, 45, 15]], 'growing into a gap moves nothing');
assertEqual(resize([seg(1, 0, 30), seg(2, 30, 30)], 1, 45, []), null, 'cannot push a segment out of the hour');
assertEqual(layout(resize([seg(1, 0, 60)], 1, 15, [])), [[1, 0, 15]], 'shrinking leaves the rest free');
assertEqual(resize([seg(1, 0, 15)], 1, 30, [busy(15, 15)]), null, 'cannot grow over another event');
assertEqual(layout(resize([seg(1, 0, 15), seg(2, 15, 15)], 1, 30, [busy(30, 15)])), [[1, 0, 30], [2, 45, 15]], 'a pushed segment hops over another event');

// --- Conflicts & totals ---
assertEqual(findConflict([seg(1, 0, 15), seg(2, 30, 15)], [busy(30, 15)])?.id, 2, 'reports which segment is double-booked');
assertEqual(findConflict([seg(1, 0, 30)], [busy(30, 30)]), undefined, 'touching edges are not a conflict');
assertEqual(minutesUsed([busy(0, 15), busy(0, 15), busy(30, 15)]), 30, 'overlapping blocks count once');

console.log(`\n-----------------------\nTests Completed: ${passed + failed}\nPassed: ${passed}\nFailed: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
