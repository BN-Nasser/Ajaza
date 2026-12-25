import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, PAGE_BLACK, series, themePage } from './palettes.ts';
import { RING_PAGE_MIN, RING_PAIR_MIN, ringTones } from './rings.ts';

type SeriesKey = keyof typeof series;
const themes = (Object.keys(series) as SeriesKey[]).filter((k) => k !== 'current');

test('the two rings clear the gap on every theme, for both kinds', () => {
  for (const k of themes) {
    const s = series[k];
    const pg = themePage(s.stay, 'dark');
    const t = ringTones(pg.bg, pg.text, s.stay, s.leave);
    assert.ok(contrast(t.service, t.stay) >= RING_PAIR_MIN, `${k} stay ${contrast(t.service, t.stay)}`);
    assert.ok(contrast(t.service, t.leave) >= RING_PAIR_MIN, `${k} leave ${contrast(t.service, t.leave)}`);
    assert.ok(contrast(t.stay, pg.bg) >= RING_PAGE_MIN, `${k} stay on page ${contrast(t.stay, pg.bg)}`);
    assert.ok(contrast(t.leave, pg.bg) >= RING_PAGE_MIN, `${k} leave on page ${contrast(t.leave, pg.bg)}`);
  }
});

test('the shipped page is black on every theme, and the gaps hold there too', () => {
  for (const k of themes) {
    const s = series[k];
    const t = ringTones(PAGE_BLACK, themePage(s.stay, 'dark').text, s.stay, s.leave);
    assert.ok(contrast(t.service, t.stay) >= RING_PAIR_MIN, `${k} stay`);
    assert.ok(contrast(t.service, t.leave) >= RING_PAIR_MIN, `${k} leave`);
  }
});

test('on eight of his ten themes the period ring keeps the kind colour, and the other two still separate', () => {
  const ten: SeriesKey[] = ['midnight', 'emerald', 'galaxy', 'teal', 'rose', 'graphite', 'arctic', 'gold', 'indigo', 'slate'];
  const inverted: SeriesKey[] = ['teal', 'arctic'];
  for (const k of ten) {
    const s = series[k];
    const t = ringTones(PAGE_BLACK, themePage(s.stay, 'dark').text, s.stay, s.leave);
    if (inverted.includes(k)) {
      assert.equal(t.arrangement, 'accent', `${k}: the palette leaves no room for a third tone`);
      assert.ok(contrast(t.service, t.stay) >= RING_PAIR_MIN, `${k} stay`);
      assert.ok(contrast(t.service, t.leave) >= RING_PAIR_MIN, `${k} leave`);
      continue;
    }
    assert.equal(t.arrangement, 'ink', k);
    assert.equal(t.stay, s.stay, `${k}: stay keeps the theme's own colour`);
    assert.equal(t.leave, s.leave, `${k}: leave keeps the theme's own colour`);
  }
});
