import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { colors } from '../theme/colors.ts';
import { font, leading, space } from '../theme/tokens.ts';
import type { Shape } from '../theme/appearance.ts';
import { diffDays } from '../engine/dates.ts';
import { ServiceBand, type Segment } from './system.tsx';
import { bezelTicks, SHAPES, tallyBlocks } from './shapeModel.ts';
import { useNum } from './common.tsx';

/**
 * The service indicator, in whichever of the five shapes he picked. All five are drawn from the
 * same three facts — the periods, today, and how much of the service has passed — so no shape can
 * tell a different story from another one.
 */

export { SHAPES } from './shapeModel.ts';

type Props = {
  shape: Shape;
  periods: Segment[];
  today: string;
  progress: number;
  /** Full size on a screen, small inside a settings tile. */
  compact?: boolean;
  /** Draw the quiet rule under a bare figure, where the page would otherwise float. */
  rule?: boolean;
  /** Thickness of the band or the tally, so a page can give the drawing weight. */
  height?: number;
  /** The colour of the period he is in, used for the dial's end cap. */
  tone?: string;
  /** What the figure inside the dial counts. */
  label?: string;
  /** The two ring colours, when a page wants them apart from the raw palette pair. */
  rings?: { service: string; stay: string; leave: string };
};

export function ServiceShape({ shape, periods, today, progress, compact, rule, height, tone, label, rings }: Props) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  if (shape === 'band') return <ServiceBand periods={periods} today={today} height={height ?? (compact ? 10 : 14)} />;
  if (shape === 'tally') return <Tally periods={periods} today={today} progress={pct} compact={compact} height={height} />;
  if (shape === 'ring') {
    // The ring he asked for: the outer one is the whole service, the inner one is the period he
    // is in right now, in that period's own colour. They move independently.
    const cur = periods.find((p) => today >= p.start && today <= (p.end ?? today));
    const share = cur ? (diffDays(cur.start, today) + 1) / Math.max(diffDays(cur.start, cur.end ?? today) + 1, 1) : 0;
    return (
      <Dial
        progress={pct}
        inner={Math.max(0, Math.min(1, share))}
        innerTone={cur ? (cur.kind === 'leave' ? rings?.leave ?? colors.leave : rings?.stay ?? colors.stay) : colors.muted}
        compact={compact}
        sweep={360}
        tone={tone}
        label={label}
        ringTone={rings?.service}
      />
    );
  }
  if (shape === 'arc') return <Dial progress={pct} compact={compact} sweep={270} tone={tone} label={label} />;
  if (shape === 'halo') return <Halo periods={periods} today={today} progress={pct} compact={compact} tone={tone} label={label} rings={rings} />;
  if (shape === 'bezel') return <Bezel progress={pct} compact={compact} tone={tone} label={label} />;
  if (shape === 'sunburst') return <Sunburst periods={periods} today={today} progress={pct} compact={compact} tone={tone} label={label} />;
  return <View style={s.figure}>{rule || compact ? <View style={s.figureRule} /> : null}</View>;
}

/**
 * A ring, or the same ring opened to an arc: one drawing, two sweeps. It is the centrepiece of
 * the page rather than a gauge: a wide track, a heavy arc of the page's own ink, a cap of the
 * period's colour where the reading stops, and the figure itself set large inside the circle.
 */
function Dial({
  progress,
  inner,
  innerTone,
  compact,
  sweep,
  tone,
  label,
  ringTone,
}: {
  progress: number;
  inner?: number;
  innerTone?: string;
  compact?: boolean;
  sweep: 360 | 270;
  tone?: string;
  label?: string;
  ringTone?: string;
}) {
  const n = useNum();
  const size = compact ? 38 : 176;
  const stroke = compact ? 4 : 13;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const span = (sweep / 360) * c;
  const filled = Math.max(span * progress, 0.5);
  const start = sweep === 270 ? 135 : -90;
  const end = start + sweep * progress;
  const cx = size / 2;
  const cy = size / 2;
  const dot = { x: cx + r * Math.cos((end * Math.PI) / 180), y: cy + r * Math.sin((end * Math.PI) / 180) };
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: compact ? 38 : 190 }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={ringTone ?? colors.stay}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${filled} ${c}`}
          transform={`rotate(${start} ${cx} ${cy})`}
        />
        {inner !== undefined ? (
          <>
            <Circle cx={cx} cy={cy} r={r - stroke - 7} stroke={colors.surfaceAlt} strokeWidth={Math.max(stroke - 5, 2)} fill="none" />
            <Circle
              cx={cx}
              cy={cy}
              r={r - stroke - 7}
              stroke={innerTone ?? colors.leave}
              strokeWidth={Math.max(stroke - 5, 2)}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${Math.max(2 * Math.PI * (r - stroke - 7) * inner, 0.5)} ${2 * Math.PI * (r - stroke - 7)}`}
              transform={`rotate(${start} ${cx} ${cy})`}
            />
          </>
        ) : null}
        {!compact && tone ? <Circle cx={dot.x} cy={dot.y} r={stroke * 0.46} fill={tone} /> : null}
      </Svg>
      {!compact ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <Text style={s.dialNum}>{n(Math.round(progress * 100))}</Text>
            <Text style={s.dialPct}>%</Text>
          </View>
          {label ? <Text style={s.dialLbl}>{label}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Two rings: the outer one is the whole service, the inner one is the period he is in.
 * One glance answers both questions the app is for - how much is behind him, and how
 * much of this period is left - without a second number on the page.
 */
function Halo({
  periods,
  today,
  progress,
  compact,
  tone,
  label,
  rings,
}: {
  periods: Segment[];
  today: string;
  progress: number;
  compact?: boolean;
  tone?: string;
  label?: string;
  rings?: { service: string; stay: string; leave: string };
}) {
  const n = useNum();
  const size = compact ? 38 : 176;
  const outer = compact ? 3 : 9;
  const inner = compact ? 2 : 6;
  const gap = compact ? 3 : 8;
  const rOuter = (size - outer) / 2;
  const rInner = rOuter - outer / 2 - gap - inner / 2;
  const cOuter = 2 * Math.PI * rOuter;
  const cInner = 2 * Math.PI * rInner;
  const current = periods.find((p) => today >= p.start && today <= (p.end ?? today));
  const share = current ? (diffDays(current.start, today) + 1) / Math.max(diffDays(current.start, current.end ?? today) + 1, 1) : 0;
  const pct = Math.max(0, Math.min(1, share));
  const cx = size / 2;
  const cy = size / 2;
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: compact ? 38 : 190 }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={rOuter} stroke={colors.surfaceAlt} strokeWidth={outer} fill="none" />
        <Circle
          cx={cx}
          cy={cy}
          r={rOuter}
          stroke={rings?.service ?? colors.ringService}
          strokeWidth={outer}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${Math.max(cOuter * progress, 0.5)} ${cOuter}`}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
        <Circle cx={cx} cy={cy} r={rInner} stroke={colors.surfaceAlt} strokeWidth={inner} fill="none" />
        <Circle
          cx={cx}
          cy={cy}
          r={rInner}
          stroke={
            current
              ? current.kind === 'leave'
                ? rings?.leave ?? colors.leave
                : rings?.stay ?? colors.stay
              : tone ?? colors.muted
          }
          strokeWidth={inner}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${Math.max(cInner * pct, 0.5)} ${cInner}`}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      </Svg>
      {!compact ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <Text style={s.dialNum}>{n(Math.round(progress * 100))}</Text>
            <Text style={s.dialPct}>%</Text>
          </View>
          {label ? <Text style={s.dialLbl}>{label}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A watch bezel: the service cut into tick marks, the passed ones inked, the last of them
 * capped in the colour of the period he is in. Reads as a gauge rather than a bar.
 */
function Bezel({ progress, compact, tone, label }: { progress: number; compact?: boolean; tone?: string; label?: string }) {
  const n = useNum();
  const size = compact ? 38 : 176;
  const cx = size / 2;
  const cy = size / 2;
  const outer = size / 2 - 1;
  const count = compact ? 24 : 60;
  const ticks = bezelTicks(count, progress);
  const tip = Math.min(Math.floor(progress * count), count - 1);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: compact ? 38 : 190 }}>
      <Svg width={size} height={size}>
        {ticks.map((t) => {
          const a = (t.at * 360 - 90) * (Math.PI / 180);
          const long = !compact && Math.round(t.at * count) % 5 === 0;
          const len = long ? size * 0.13 : size * 0.075;
          const colour = !t.passed ? colors.surfaceHi : Math.round(t.at * count) === tip && tone ? tone : colors.stay;
          return (
            <Line
              key={t.at}
              x1={cx + Math.cos(a) * (outer - len)}
              y1={cy + Math.sin(a) * (outer - len)}
              x2={cx + Math.cos(a) * outer}
              y2={cy + Math.sin(a) * outer}
              stroke={colour}
              strokeWidth={compact ? 1.6 : long ? 3 : 2}
              strokeLinecap="round"
            />
          );
        })}
      </Svg>
      {!compact ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <Text style={s.dialNum}>{n(Math.round(progress * 100))}</Text>
            <Text style={s.dialPct}>%</Text>
          </View>
          {label ? <Text style={s.dialLbl}>{label}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The service as a sunburst: one arc per period, the ones behind him inked, the one he is
 * in coloured, the ones ahead left faint. It shows the rotation itself, not only the share.
 */
function Sunburst({
  periods,
  today,
  progress,
  compact,
  tone,
  label,
}: {
  periods: Segment[];
  today: string;
  progress: number;
  compact?: boolean;
  tone?: string;
  label?: string;
}) {
  const n = useNum();
  const size = compact ? 38 : 176;
  const cx = size / 2;
  const cy = size / 2;
  const stroke = compact ? 4 : 12;
  const r = (size - stroke) / 2 - (compact ? 0 : 6);
  const lengths = periods.map((p) => Math.max(diffDays(p.start, p.end ?? p.start) + 1, 1));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const gapDeg = periods.length > 1 ? (compact ? 3 : 2.4) : 0;
  let at = 0;
  const arcs = periods.map((p, i) => {
    const share = lengths[i] / total;
    const from = at * 360 - 90 + gapDeg / 2;
    const sweep = share * 360 - gapDeg;
    at += share;
    const isNow = today >= p.start && today <= (p.end ?? today);
    const done = p.end !== undefined && today > p.end;
    const colour = isNow ? tone ?? (p.kind === 'stay' ? colors.stay : colors.leave) : done ? colors.stay : colors.surfaceHi;
    const a0 = (from * Math.PI) / 180;
    const a1 = ((from + Math.max(sweep, 0.6)) * Math.PI) / 180;
    const large = sweep > 180 ? 1 : 0;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    return <Path key={`${p.start}`} d={`M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`} stroke={colour} strokeWidth={stroke} fill="none" strokeLinecap="butt" />;
  });
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: compact ? 38 : 190 }}>
      <Svg width={size} height={size}>
        {arcs}
      </Svg>
      {!compact ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <Text style={s.dialNum}>{n(Math.round(progress * 100))}</Text>
            <Text style={s.dialPct}>%</Text>
          </View>
          {label ? <Text style={s.dialLbl}>{label}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The service cut into equal blocks, each coloured by what it holds, held back where it is ahead. */
function Tally({ periods, progress, compact, height }: { periods: Segment[]; today: string; progress: number; compact?: boolean; height?: number }) {
  const blocks = tallyBlocks(periods, compact ? 9 : 24, progress);
  return (
    <View style={[s.tally, compact ? { height: 14, gap: 2 } : { height: height ?? 22 }]}>
      {blocks.map((b, i) => (
        <View key={i} style={[s.block, { backgroundColor: b.tone ? (b.ahead ? b.tone + '66' : b.tone) : colors.surfaceAlt }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  dialNum: { color: colors.text, fontSize: 44, lineHeight: 50, fontWeight: '800', letterSpacing: -1 },
  dialPct: { color: colors.textDim, fontSize: font.heading, lineHeight: leading.heading, fontWeight: '700', marginTop: 6 },
  dialLbl: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 2 },
  tally: { flexDirection: 'row', gap: 3, alignItems: 'stretch' },
  block: { flex: 1, borderRadius: 2 },
  figure: { minHeight: 0 },
  figureRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderHi, marginTop: space.md, alignSelf: 'stretch' },
});
