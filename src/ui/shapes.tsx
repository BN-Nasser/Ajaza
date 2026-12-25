import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme/colors.ts';
import { font, leading, space } from '../theme/tokens.ts';
import type { Shape } from '../theme/appearance.ts';
import { diffDays } from '../engine/dates.ts';
import { ServiceBand, type Segment } from './system.tsx';
import { SHAPES, tallyBlocks } from './shapeModel.ts';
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
};

export function ServiceShape({ shape, periods, today, progress, compact, rule, height, tone, label }: Props) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  if (shape === 'band') return <ServiceBand periods={periods} today={today} height={height ?? (compact ? 10 : 14)} />;
  if (shape === 'tally') return <Tally periods={periods} today={today} progress={pct} compact={compact} height={height} />;
  if (shape === 'ring') return <Dial progress={pct} compact={compact} sweep={360} tone={tone} label={label} />;
  if (shape === 'arc') return <Dial progress={pct} compact={compact} sweep={270} tone={tone} label={label} />;
  return <View style={s.figure}>{rule || compact ? <View style={s.figureRule} /> : null}</View>;
}

/**
 * A ring, or the same ring opened to an arc: one drawing, two sweeps. It is the centrepiece of
 * the page rather than a gauge: a wide track, a heavy arc of the page's own ink, a cap of the
 * period's colour where the reading stops, and the figure itself set large inside the circle.
 */
function Dial({
  progress,
  compact,
  sweep,
  tone,
  label,
}: {
  progress: number;
  compact?: boolean;
  sweep: 360 | 270;
  tone?: string;
  label?: string;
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
          stroke={colors.text}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${filled} ${c}`}
          transform={`rotate(${start} ${cx} ${cy})`}
        />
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
