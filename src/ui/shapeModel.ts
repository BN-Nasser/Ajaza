import { colors } from '../theme/colors.ts';
import { diffDays } from '../engine/dates.ts';
import type { Segment } from './system.tsx';
import type { Shape } from '../theme/appearance.ts';

/** The ways the service can be drawn, in the order they are offered. */
export const SHAPES: Shape[] = ['band', 'ring', 'arc', 'tally', 'figure', 'halo', 'bezel', 'sunburst'];

/** The tick marks of a bezel: how many, and which of them have been passed. */
export function bezelTicks(count: number, progress: number): { at: number; passed: boolean }[] {
  const out: { at: number; passed: boolean }[] = [];
  for (let i = 0; i < count; i++) out.push({ at: i / count, passed: i / count <= progress });
  return out;
}

/** The blocks of a tally: which kind each block holds, and whether it is still ahead of today. */
export function tallyBlocks(periods: Segment[], count: number, progress: number): { tone: string | null; ahead: boolean }[] {
  const lengths = periods.map((p) => Math.max(diffDays(p.start, p.end ?? p.start) + 1, 1));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const out: { tone: string | null; ahead: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const at = (i / count) * total;
    let acc = 0;
    let tone: string | null = null;
    for (let j = 0; j < periods.length; j++) {
      if (at >= acc && at < acc + lengths[j]) {
        tone = periods[j].kind === 'stay' ? colors.stay : periods[j].kind === 'leave' ? colors.leave : colors.pass;
        break;
      }
      acc += lengths[j];
    }
    out.push({ tone, ahead: i / count > progress });
  }
  return out;
}

