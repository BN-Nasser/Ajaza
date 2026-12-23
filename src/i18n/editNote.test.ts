import test from 'node:test';
import assert from 'node:assert/strict';
import { editNoteLine } from './editNote.ts';

const plain = (v: number) => String(v);
const day = (d: string) => d;

test('a plain move says how many periods went with it', () => {
  assert.equal(editNoteLine({ moved: { count: 4, days: 3 } }, 'ar', plain, day), 'اتحركت 4 فترات بعدها بـ 3 أيام');
  assert.equal(editNoteLine({ moved: { count: 4, days: 3 } }, 'en', plain, day), 'moved 4 later periods by 3 days');
  assert.equal(editNoteLine({ moved: { count: 13, days: 3 } }, 'ar', plain, day), 'اتحركت 13 فترة بعدها بـ 3 أيام');
  assert.equal(editNoteLine({ moved: { count: 1, days: 3 } }, 'en', plain, day), 'moved 1 later period by 3 days');
});

test('a shrink and a clamp are added in the same line', () => {
  const line = editNoteLine({ moved: { count: 0, days: 0 }, shrunk: { start: '2026-12-18', end: '2026-12-18' }, clampedTo: '2026-12-19' }, 'ar', plain, day);
  assert.equal(line, 'اللي قبلها بقت تنتهي 2026-12-18 · أقرب تاريخ ممكن 2026-12-19');
});

test('an edit that changed nothing says nothing', () => {
  assert.equal(editNoteLine({ moved: { count: 0, days: 0 } }, 'ar', plain, day), null);
});
