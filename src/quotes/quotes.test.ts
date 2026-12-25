import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteForDay } from './pick.ts';
import { VERSES } from './verses.ts';
import { addDays } from '../engine/dates.ts';
import { mergeShipped, shippedPhrases } from './pool.ts';

test('every verse has a surah:ayah reference and text', () => {
  assert.ok(VERSES.length >= 20);
  for (const v of VERSES) {
    assert.match(v.ref, /^\d{1,3}:\d{1,3}$/);
    assert.ok(v.text.length > 10);
  }
});

test('quote is stable for a day and always defined across a year', () => {
  assert.deepEqual(quoteForDay('2026-12-06'), quoteForDay('2026-12-06'));
  let d = '2026-12-01';
  const kinds = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const q = quoteForDay(d);
    assert.ok(q.text.length > 5);
    kinds.add(q.kind);
    d = addDays(d, 1);
  }
  assert.equal(kinds.size, 2);
});

test('94:5 is present and mentions hardship and ease', () => {
  const v = VERSES.find((x) => x.ref === '94:5')!;
  const letters = v.text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
  assert.ok(letters.includes('العسر') || letters.includes('ٱلعسر'));
  assert.ok(letters.includes('يسرا'));
});

import { SURAH_AR, SURAH_EN } from './surahs.ts';
test('every stored verse has a surah name in both languages', () => {
  for (const v of VERSES) {
    const n = Number(v.ref.split(':')[0]);
    assert.ok(SURAH_AR[n] && SURAH_EN[n], v.ref);
  }
});

test('his own lines join the sentence days and never replace a verse', () => {
  const mine = [{ id: 'user:1', text: 'جملة من عندي', origin: 'user' as const }];
  const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'];
  for (const d of days) {
    assert.deepEqual(quoteForDay(d, mine).kind, quoteForDay(d).kind);
  }
  const seen = days.map((d) => quoteForDay(d, mine));
  assert.ok(seen.some((q) => q.kind === 'sentence'));
});

test('94:5 and 94:6 stay side by side in the rotation, as they are in the surah', () => {
  const a = VERSES.findIndex((v) => v.ref === '94:5');
  const b = VERSES.findIndex((v) => v.ref === '94:6');
  assert.ok(a >= 0 && b >= 0);
  assert.equal(b, a + 1);
});

test('rewritten lines keep their identity, so his edits and deletions still stand', () => {
  const shipped = shippedPhrases();
  // He edits one line and deletes another, then a later build ships new wording for the same slots.
  const edited = shipped.map((p) => (p.id === 'builtin:6' ? { ...p, text: 'كلامي أنا' } : p));
  const kept = edited.filter((p) => p.id !== 'builtin:4');
  const merged = mergeShipped(kept, 1, 1);
  assert.equal(merged.length, kept.length, 'nothing comes back');
  assert.ok(!merged.some((p) => p.id === 'builtin:4'), 'the deleted line stays deleted');
  assert.equal(merged.find((p) => p.id === 'builtin:6')?.text, 'كلامي أنا', 'his edit stands');
  assert.equal(merged.find((p) => p.id === 'builtin:7')?.text, shipped[7].text, 'the rest is the current wording');
});
