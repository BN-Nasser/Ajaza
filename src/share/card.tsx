import React, { forwardRef } from 'react';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { ISODate } from '../engine/dates.ts';
import { diffDays } from '../engine/dates.ts';
import { formatDate } from '../format.ts';
import type { Lang } from '../data/types.ts';
import type { Shape } from '../theme/appearance.ts';
import { Circle } from 'react-native-svg';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';

/**
 * The plan as one picture he can send on WhatsApp, drawn in the app's own language: the record
 * on a near-black page, the whole service as one coloured band with today a tick on it, the one
 * big number, then ruled rows with the figure at the far end. No card, no border, no gradient.
 */

export interface CardData {
  daysLeft: number;
  served: number;
  total: number;
  progress: number;
  startDate: ISODate;
  endDate: ISODate;
  today: ISODate;
  periods: { kind: 'stay' | 'leave'; start: ISODate; end?: ISODate }[];
  periodKind: 'stay' | 'leave' | null;
  periodDay: number;
  periodLen: number;
  leavesLeft: number;
  nextLeave: ISODate | null;
}

export const CARD_W = 1080;
export const CARD_H = 1350;

const PAD = 88;
const W = CARD_W;

/** A number is an LTR island inside the Arabic line, so a sign or a percent never flips. */
const ltr = (s: string) => `\u202A${s}\u202C`;
/**
 * The drawing's own direction is LTR so the anchors behave the same everywhere, which means an
 * Arabic line has to be marked as an RTL run itself, or its words come out in the wrong order.
 */
const rtl = (s: string) => `\u202B${s}\u202C`;

export const PlanCard = forwardRef<Svg, { data: CardData; lang: Lang; shape?: Shape }>(function PlanCard({ data, lang, shape = 'band' }, ref) {
  const ar = lang === 'ar';
  const right = W - PAD;
  const left = PAD;
  const anchor = ar ? 'end' : 'start';
  const x = ar ? right : left;
  const far = ar ? left : right;
  const farAnchor = ar ? 'start' : 'end';
  const daysWord = t(lang, 'daysUnit');
  const tone = data.periodKind === 'leave' ? colors.leave : colors.stay;

  const bandX = PAD;
  const bandW = W - PAD * 2;
  const bandY = 604;
  const bandH = 22;
  const totalDays = Math.max(data.total, 1);
  const pieces: { x: number; w: number; color: string }[] = [];
  for (const p of data.periods) {
    const start = Math.max(diffDays(data.startDate, p.start), 0);
    const end = Math.min(p.end ? diffDays(data.startDate, p.end) + 1 : totalDays, totalDays);
    const len = Math.max(end - start, 0);
    if (!len) continue;
    const past = diffDays(data.today, p.start) <= 0;
    const base = p.kind === 'stay' ? colors.stay : colors.leave;
    if (past) {
      const done = Math.min(Math.max(diffDays(p.start, data.today) + 1, 0), len);
      if (done) pieces.push({ x: bandX + (start / totalDays) * bandW, w: (done / totalDays) * bandW, color: base });
      if (len - done) pieces.push({ x: bandX + ((start + done) / totalDays) * bandW, w: ((len - done) / totalDays) * bandW, color: base + '3D' });
    } else {
      pieces.push({ x: bandX + (start / totalDays) * bandW, w: (len / totalDays) * bandW, color: base + '3D' });
    }
  }
  const nowX = bandX + Math.min(Math.max(data.progress, 0), 1) * bandW;

  const rows: { label: string; value: string; tone?: string }[] = [];
  if (data.periodKind) {
    rows.push({
      label: t(lang, 'todayIs'),
      value: `${t(lang, data.periodKind)} \u00b7 ${t(lang, 'dayOf')} ${ltr(String(data.periodDay))} ${t(lang, 'ofN')} ${ltr(String(data.periodLen))}`,
      tone,
    });
  }
  rows.push({ label: t(lang, 'leavesLeft'), value: ltr(String(data.leavesLeft)), tone: colors.leave });
  if (data.nextLeave) rows.push({ label: t(lang, 'nextLeaveLbl'), value: formatDate(data.nextLeave, lang), tone: colors.leave });
  rows.push({ label: t(lang, 'endsOn'), value: formatDate(data.endDate, lang) });

  return (
    <Svg ref={ref} width={CARD_W} height={CARD_H} viewBox={`0 0 ${CARD_W} ${CARD_H}`} {...({ direction: 'ltr' } as object)}>
      <Rect x="0" y="0" width={CARD_W} height={CARD_H} fill={colors.bg} />

      <SvgText x={x} y="118" fill={colors.text} fontSize="44" fontWeight="700" textAnchor={anchor}>
        {ar ? rtl(t(lang, 'appName')) : t(lang, 'appName')}
      </SvgText>
      <SvgText x={far} y="118" fill={colors.muted} fontSize="26" textAnchor={farAnchor}>
        {ar ? rtl(formatDate(data.today, lang)) : formatDate(data.today, lang)}
      </SvgText>
      <Rect x={PAD} y="152" width={bandW} height="1" fill={colors.border} />

      <SvgText x={x} y="330" fill={colors.muted} fontSize="30" textAnchor={anchor}>
        {ar ? rtl(t(lang, 'cardLeftLbl')) : t(lang, 'cardLeftLbl')}
      </SvgText>
      <SvgText x={x} y="520" fill={colors.text} fontSize="200" fontWeight="700" textAnchor={anchor}>
        {ltr(String(data.daysLeft))}
      </SvgText>
      <SvgText x={x} y="566" fill={colors.textDim} fontSize="36" textAnchor={anchor}>
        {ar ? rtl(daysWord) : daysWord}
      </SvgText>

      {shape === 'band'
        ? pieces.map((p, i) => <Rect key={i} x={p.x} y={bandY} width={Math.max(p.w, 0.8)} height={bandH} fill={p.color} />)
        : null}
      {shape === 'tally' ? <TallyBlocks pieces={pieces} x={bandX} y={bandY} w={bandW} h={bandH} progress={data.progress} /> : null}
      {shape === 'ring' || shape === 'arc' ? <Dial x={W / 2} y={bandY + bandH / 2} progress={data.progress} sweep={shape === 'ring' ? 360 : 270} /> : null}
      {shape === 'band' || shape === 'tally' ? <Rect x={nowX - 1} y={bandY - 8} width={3} height={bandH + 16} fill={colors.text} /> : null}
      {shape === 'band' || shape === 'tally' ? (
        <>
          <SvgText x={right} y={bandY + bandH + 42} fill={colors.muted} fontSize="24" textAnchor="end">
            {ar ? rtl(formatDate(data.startDate, lang)) : formatDate(data.startDate, lang)}
          </SvgText>
          <SvgText x={left} y={bandY + bandH + 42} fill={colors.muted} fontSize="24" textAnchor="start">
            {ar ? rtl(formatDate(data.endDate, lang)) : formatDate(data.endDate, lang)}
          </SvgText>
          <SvgText x={W / 2} y={bandY + bandH + 42} fill={colors.textDim} fontSize="24" textAnchor="middle">
            {ltr(`${Math.round(data.progress * 100)}%`)}
          </SvgText>
        </>
      ) : (
        <>
          {/* No ends to label. A rule holds the place the band had, and one line carries the two
              facts the rows below do not state: since when, and how far in. */}
          <Rect x={PAD} y={bandY + bandH} width={bandW} height="1" fill={colors.border} />
          <SvgText x={right} y={bandY + bandH + 42} fill={colors.muted} fontSize="24" textAnchor="end">
            {ar
              ? rtl(`${t(lang, 'fromLbl')} ${formatDate(data.startDate, lang)}`)
              : `${t(lang, 'fromLbl')} ${formatDate(data.startDate, lang)}`}
          </SvgText>
          {shape === 'figure' ? (
            <SvgText x={left} y={bandY + bandH + 42} fill={colors.textDim} fontSize="24" textAnchor="start">
              {ltr(`${Math.round(data.progress * 100)}%`)}
            </SvgText>
          ) : null}
        </>
      )}

      {rows.map((r, i) => {
        const y = 760 + i * 118;
        return (
          <React.Fragment key={r.label}>
            <Rect x={PAD} y={y} width={bandW} height="1" fill={colors.border} />
            <SvgText x={x} y={y + 62} fill={colors.textDim} fontSize="34" textAnchor={anchor}>
              {ar ? rtl(r.label) : r.label}
            </SvgText>
            <SvgText x={far} y={y + 62} fill={r.tone ?? colors.text} fontSize="40" fontWeight="700" textAnchor={farAnchor}>
              {ar ? rtl(r.value) : r.value}
            </SvgText>
          </React.Fragment>
        );
      })}

      <SvgText x={x} y={CARD_H - 62} fill={colors.muted} fontSize="24" textAnchor={anchor}>
        {ar ? rtl(t(lang, 'cardTagline')) : t(lang, 'cardTagline')}
      </SvgText>
    </Svg>
  );
});

/** Turn the drawn card into a PNG file and hand it to the phone's share sheet. */
export async function sharePlanImage(ref: { toDataURL(cb: (b: string) => void, options?: object): void }, lang: Lang): Promise<void> {
  const base64 = await new Promise<string>((resolve, reject) => {
    try {
      ref.toDataURL((b) => (b ? resolve(b) : reject(new Error('empty image'))), { width: CARD_W, height: CARD_H });
    } catch (e) {
      reject(e);
    }
  });
  const uri = `${FS.cacheDirectory ?? ''}ajaza-plan.png`;
  await FS.writeAsStringAsync(uri, base64, { encoding: FS.EncodingType.Base64 });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t(lang, 'shareImage') });
}

/** The card's numbers, taken from the same plan the screens read. */
export function cardData(
  plan: { periods: { kind: 'stay' | 'leave'; start: ISODate; end?: ISODate }[]; leavesRemaining: number },
  settings: { startDate: ISODate; endDate: ISODate },
  today: ISODate,
  current: number,
  daysLeft: number,
): CardData {
  const total = diffDays(settings.startDate, settings.endDate) + 1;
  const served = Math.min(Math.max(diffDays(settings.startDate, today) + 1, 0), total);
  const p = current >= 0 ? plan.periods[current] : null;
  const nextLeave = plan.periods.find((x) => x.kind === 'leave' && x.start > today)?.start ?? null;
  return {
    daysLeft,
    served,
    total,
    progress: total ? served / total : 0,
    startDate: settings.startDate,
    endDate: settings.endDate,
    today,
    periods: plan.periods,
    periodKind: p ? p.kind : null,
    periodDay: p ? diffDays(p.start, today) + 1 : 0,
    periodLen: p && p.end ? diffDays(p.start, p.end) + 1 : 0,
    leavesLeft: plan.leavesRemaining,
    nextLeave,
  };
}

/** The same band cut into equal blocks: one shape, read as a tally. */
function TallyBlocks({ pieces, x, y, w, h, progress }: { pieces: { color: string }[]; x: number; y: number; w: number; h: number; progress: number }) {
  const count = 24;
  const gap = 6;
  const bw = (w - gap * (count - 1)) / count;
  const out: React.ReactElement[] = [];
  for (let i = 0; i < count; i++) {
    const at = i / count;
    const tone = pieces[Math.min(Math.floor(at * pieces.length), pieces.length - 1)]?.color ?? colors.surfaceAlt;
    const ahead = at > progress;
    out.push(<Rect key={i} x={x + i * (bw + gap)} y={y} width={bw} height={h} rx="3" fill={ahead ? tone.slice(0, 7) + '3D' : tone.slice(0, 7)} />);
  }
  return <>{out}</>;
}

/** A ring or an arc, the same drawing at two sweeps, with the reading inside it. */
function Dial({ x, y, progress, sweep }: { x: number; y: number; progress: number; sweep: 360 | 270 }) {
  const r = 64;
  const stroke = 13;
  const c = 2 * Math.PI * r;
  const span = (sweep / 360) * c;
  const filled = Math.max(span * progress, 1);
  return (
    <>
      <Circle cx={x} cy={y} r={r} stroke={colors.surfaceHi} strokeWidth={stroke} fill="none" />
      <Circle
        cx={x}
        cy={y}
        r={r}
        stroke={colors.text}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${filled} ${c}`}
        transform={sweep === 270 ? `rotate(135 ${x} ${y})` : `rotate(-90 ${x} ${y})`}
      />
      <SvgText x={x} y={y + 8} fill={colors.textDim} fontSize="22" fontWeight="700" textAnchor="middle">
        {ltr(`${Math.round(progress * 100)}%`)}
      </SvgText>
    </>
  );
}
