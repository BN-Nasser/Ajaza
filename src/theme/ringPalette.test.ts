import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, PAGE_BLACK } from './palettes.ts';
import { deltaE, RING_COLOURS } from './ringPalette.ts';

test('no two ring colours look the same at ring thickness', () => {
  let worst = Infinity;
  let pair = '';
  for (let i = 0; i < RING_COLOURS.length; i++) {
    for (let j = i + 1; j < RING_COLOURS.length; j++) {
      const d = deltaE(RING_COLOURS[i], RING_COLOURS[j]);
      if (d < worst) {
        worst = d;
        pair = `${RING_COLOURS[i]} ${RING_COLOURS[j]}`;
      }
    }
  }
  assert.ok(worst >= 12, `closest pair ${pair} is ${worst.toFixed(1)}`);
});

test('every ring colour is visible on the page', () => {
  for (const c of RING_COLOURS) {
    assert.ok(contrast(c, PAGE_BLACK) >= 3, `${c} is ${contrast(c, PAGE_BLACK)} on the page`);
  }
});

test('the grid is big enough to be a choice, and has no duplicates', () => {
  assert.ok(RING_COLOURS.length >= 20, `${RING_COLOURS.length} colours`);
  assert.equal(new Set(RING_COLOURS.map((c) => c.toLowerCase())).size, RING_COLOURS.length);
});
