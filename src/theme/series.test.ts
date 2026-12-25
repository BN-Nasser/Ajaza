import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, series } from './palettes.ts';
import { customPair, paletteFor, withDefaults, type Accent, type Shape } from './appearance.ts';
import { SHAPES, tallyBlocks } from '../ui/shapeModel.ts';

/** Two meanings that are closer than this cannot be told apart at a glance on a phone. */
const APART = 40;

test('every palette keeps the four meanings apart', () => {
  for (const [name, set] of Object.entries(series)) {
    const keys = ['stay', 'leave', 'ramadan', 'pass'] as const;
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const d = distance(set[keys[i]], set[keys[j]]);
        assert.ok(d >= APART, `${name}: ${keys[i]} and ${keys[j]} are only ${d} apart`);
      }
    }
  }
});

test('the tunable palette keeps stay and leave apart whichever accent is live', () => {
  for (const accent of ['paper', 'amber', 'teal', 'blue'] as Accent[]) {
    const pair = customPair(accent);
    const d = distance(pair.stay, pair.leave);
    assert.ok(d >= APART, `accent ${accent}: stay and leave are only ${d} apart`);
  }
});

test('the live palette carries the chosen series, and a paper page darkens it rather than hiding it', () => {
  const dark = paletteFor(withDefaults({ palette: 'cool' }));
  const light = paletteFor(withDefaults({ mode: 'light', palette: 'cool' }));
  assert.equal(dark.stay, series.cool.stay);
  assert.notEqual(light.stay, dark.stay);
});

test('an appearance saved by an older build gets a shape and a palette instead of crashing', () => {
  const old = withDefaults({ mode: 'dark', accent: 'paper', scale: 'm' } as never);
  assert.equal(old.shape, 'band');
  assert.equal(old.palette, 'current');
  assert.equal(paletteFor(old).stay.length, 7);
});

test('all five shapes exist, are distinct, and the tally draws its own blocks', () => {
  assert.equal(SHAPES.length, 5);
  assert.equal(new Set<Shape>(SHAPES).size, 5);
  const periods = [
    { kind: 'stay' as const, start: '2026-01-01', end: '2026-01-10' },
    { kind: 'leave' as const, start: '2026-01-11', end: '2026-01-20' },
    { kind: 'stay' as const, start: '2026-01-21', end: '2026-01-31' },
  ];
  const blocks = tallyBlocks(periods, 24, 0.4);
  assert.equal(blocks.length, 24);
  // The middle of the plan is the leave block, so it must not read as the first stay block.
  assert.notEqual(blocks[0].tone, blocks[8].tone);
  assert.equal(blocks[0].ahead, false);
  assert.equal(blocks[23].ahead, true);
});
