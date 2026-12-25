import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, distance, inks, series } from './palettes.ts';
import { customPair, DEFAULT_APPEARANCE, paletteFor, withDefaults, type Accent, type Shape } from './appearance.ts';
import { SHAPES, tallyBlocks } from '../ui/shapeModel.ts';
import { periodsApart } from './rings.ts';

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
  // Whatever palette ships as the default, a saved appearance from before the move gets it.
  assert.equal(old.palette, DEFAULT_APPEARANCE.palette);
  assert.equal(paletteFor(old).stay.length, 7);
});

test('every shape exists, is distinct, and the tally draws its own blocks', () => {
  assert.equal(SHAPES.length, 8);
  assert.equal(new Set<Shape>(SHAPES).size, 8);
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

test('every palette carries ink it can actually be read on', () => {
  for (const [name, both] of Object.entries(inks)) {
    for (const mode of ['dark', 'light'] as const) {
      const g = both[mode];
      assert.ok(contrast(g.text, g.bg) >= 7, `${name}/${mode}: text on the page is ${contrast(g.text, g.bg)}`);
      assert.ok(contrast(g.textDim, g.bg) >= 4.5, `${name}/${mode}: dim text is ${contrast(g.textDim, g.bg)}`);
      assert.ok(contrast(g.muted, g.bg) >= 3, `${name}/${mode}: muted text is ${contrast(g.muted, g.bg)}`);
      assert.ok(contrast(g.text, g.surface) >= 6, `${name}/${mode}: text on a card is ${contrast(g.text, g.surface)}`);
      assert.ok(contrast(g.border, g.bg) >= 1.15, `${name}/${mode}: the hairline is invisible`);
    }
  }
});

test('the page follows the palette, not the default one', () => {
  const sand = paletteFor(withDefaults({ palette: 'linen' }));
  const plum = paletteFor(withDefaults({ palette: 'steel' }));
  const def = paletteFor(withDefaults({ palette: 'current' }));
  assert.notEqual(sand.bg, def.bg);
  assert.notEqual(sand.text, def.text);
  assert.notEqual(plum.text, sand.text);
  // and the ink is not a neutral white on a tinted ground
  assert.notEqual(sand.text, '#FFFFFF');
});

test('a ring colour of his own wins over the theme, and clearing it goes back', () => {
  const base = { ...DEFAULT_APPEARANCE, palette: 'midnight' as const };
  const fromTheme = paletteFor(base);
  const picked = paletteFor({ ...base, rings: { stay: '#c54476', leave: '#2ecbec', service: '#F4F1E9' } });
  assert.equal(picked.stay, '#c54476');
  assert.equal(picked.leave, '#2ecbec');
  assert.equal(picked.ringService, '#F4F1E9');
  const back = paletteFor({ ...base, rings: {} });
  assert.equal(back.stay, fromTheme.stay);
  assert.equal(back.leave, fromTheme.leave);
  assert.equal(back.ringService, fromTheme.ringService);
});

test('the three ring colours stand on their own: picking one never moves the others', () => {
  const base = { ...DEFAULT_APPEARANCE, palette: 'midnight' as const };
  const theme = paletteFor(base);
  const serviceOnly = paletteFor({ ...base, rings: { service: '#F4F1E9' } });
  assert.equal(serviceOnly.stay, theme.stay);
  assert.equal(serviceOnly.leave, theme.leave);
  const stayOnly = paletteFor({ ...base, rings: { stay: '#fb93b4' } });
  assert.equal(stayOnly.ringService, theme.ringService);
  assert.equal(stayOnly.leave, theme.leave);
  const leaveOnly = paletteFor({ ...base, rings: { leave: '#82cd81' } });
  assert.equal(leaveOnly.ringService, theme.ringService);
  assert.equal(leaveOnly.stay, theme.stay);
});

test('the two period colours are told apart before he picks anything', () => {
  for (const key of ['midnight', 'emerald', 'gold', 'slate', 'rose', 'arctic', 'graphite', 'teal', 'galaxy', 'indigo', 'mono'] as const) {
    const p = paletteFor({ ...DEFAULT_APPEARANCE, palette: key });
    // Contrast alone let two pinks through; the pair has to be a different colour, not a shade.
    assert.ok(periodsApart(p.stay, p.leave), `${key}: ${p.stay} and ${p.leave} are one family`);
    assert.ok(contrast(p.leave, inks[key].dark.bg) >= 2.6, `${key}: leave on the page`);
  }
  // His own pick is his: it is not moved.
  const picked = paletteFor({ ...DEFAULT_APPEARANCE, palette: 'midnight', rings: { stay: '#c54476', leave: '#fb93b4' } });
  assert.equal(picked.stay, '#c54476');
  assert.equal(picked.leave, '#fb93b4');
});
