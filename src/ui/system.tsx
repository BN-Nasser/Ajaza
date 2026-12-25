import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { useAlign, useStyles } from './common.tsx';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { Icon, type IconName } from './Icon.tsx';
import { diffDays } from '../engine/dates.ts';

/**
 * The record. One page is a page of his service record: a hairline rule, a margin, the name of
 * the thing, and its figure at the far end. Nothing here draws a card or a box; the only
 * filled surfaces are the one thing that is true right now and the ayah band.
 */

/** Digits are always tabular so two figures on two lines line up to the pixel. */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * A number, a percentage or a signed figure is an LTR island inside an Arabic line. Without
 * the isolate the bidi algorithm treats a leading "+" as an Arabic character and parks it on
 * the wrong side of the digits ("+5" comes out "5+"); between LRE and PDF it stays put.
 */
export const ltr = (s: string) => `\u202A${s}\u202C`;

export function Page({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView contentContainerStyle={[{ paddingHorizontal: geo.gutter, paddingTop: space.md, paddingBottom: 104 }, style]}>{children}</ScrollView>
  );
}

/** The top line of a page: what this page is, and the one fact that dates it. */
export function Head({ title, meta }: { title: string; meta?: ReactNode }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return (
    <View style={s.head}>
      <Text style={[s.headTitle, a]}>{title}</Text>
      {meta ? <Text style={[s.headMeta, tabular]}>{meta}</Text> : null}
    </View>
  );
}

/** A hairline. The only divider the app has. */
export function Rule({ color, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: color ?? colors.border }, style]} />;
}

/** A small label that opens a group of entries, with the rule running out to the margin. */
export function SectionMark({ children }: { children: ReactNode }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return (
    <View style={s.section}>
      <Text style={[s.sectionText, a]}>{children}</Text>
      <View style={s.sectionRule} />
    </View>
  );
}

/**
 * One ruled entry: the name on the reading side, the figure at the far end, an optional line
 * under it. Tapping is what makes it editable, and an entry that can be tapped says so with a
 * chevron at the far end.
 */
export function Entry({
  label,
  value,
  sub,
  tone,
  onPress,
  chevron,
  last,
  strong,
}: {
  label: ReactNode;
  value?: ReactNode;
  sub?: ReactNode;
  tone?: string;
  onPress?: () => void;
  chevron?: boolean;
  last?: boolean;
  strong?: boolean;
}) {
  const s = useStyles(makeSx);
  const a = useAlign();
  const body = (
    <>
      <View style={s.entryMain}>
        <Text style={[s.entryLabel, a, strong ? { color: colors.text } : null]}>{label}</Text>
        {sub ? <Text style={[s.entrySub, a]}>{sub}</Text> : null}
      </View>
      {value !== undefined ? <Text style={[s.entryValue, tabular, tone ? { color: tone } : null]}>{value}</Text> : null}
      {chevron ? <Icon name="chevRight" color={colors.muted} size={14} /> : null}
    </>
  );
  const shape = [s.entry, last ? { borderBottomWidth: 0 } : null];
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [shape, pressed ? { opacity: 0.55 } : null]} accessibilityRole="button">
      {body}
    </Pressable>
  ) : (
    <View style={shape}>{body}</View>
  );
}

/**
 * The one big number on a page. It stands alone on its own line, with the words that say what
 * it counts underneath, because a figure and its label set side by side fight for the eye.
 */
export function Figure({ value, unit, sub, tone, size = font.display }: { value: ReactNode; unit?: ReactNode; sub?: ReactNode; tone?: string; size?: number }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return (
    <View>
      <Text style={[s.figureValue, tabular, { fontSize: size, lineHeight: Math.round(size * 1.06) }, tone ? { color: tone } : null]}>
        {typeof value === 'number' ? ltr(String(value)) : value}
      </Text>
      {unit ? <Text style={[s.figureUnit, a]}>{unit}</Text> : null}
      {sub ? <Text style={[s.figureSub, a, tabular]}>{sub}</Text> : null}
    </View>
  );
}

/**
 * A signed number whose sign stays in front of the digits. In one string the bidi algorithm
 * moves the sign after the digits in Arabic ("5+"), so the sign and the number are two pieces
 * laid out in a row: the sign comes first, which in RTL is the right-hand side.
 */
export function Signed({ value, style, digits = String }: { value: number; style?: StyleProp<TextStyle>; digits?: (n: number) => string }) {
  const sign = value < 0 ? '\u2212' : '+';
  return <Text style={[style, tabular]}>{ltr(`${sign}${digits(Math.abs(value))}`)}</Text>;
}

/**
 * The one selection language: the chosen option is a solid block of the interface's ink with
 * the page showing through its letters. Everything else is plain text on the page.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  compact,
}: {
  options: { id: T; label: string; tone?: string }[];
  value: T;
  onChange: (id: T) => void;
  compact?: boolean;
}) {
  const s = useStyles(makeSx);
  return (
    <View style={[s.segRow, compact ? s.segRowCompact : null]}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={({ pressed }) => [
              s.seg,
              compact ? s.segCompact : null,
              on ? { backgroundColor: o.tone ?? colors.accent } : null,
              pressed && !on ? { opacity: 0.55 } : null,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[s.segText, on ? { color: o.tone ? colors.onAccent : colors.onAccent, fontWeight: '700' } : null]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A row that does something: a rule above it, the words, and the way in. */
export function Action({ label, onPress, tone, icon, strong }: { label: string; onPress?: () => void; tone?: string; icon?: IconName; strong?: boolean }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.action, pressed ? { opacity: 0.55 } : null]}
      accessibilityRole="button"
    >
      <Text style={[s.actionText, a, { color: tone ?? (strong ? colors.text : colors.textDim) }]}>{label}</Text>
      {icon ? <Icon name={icon} color={tone ?? colors.muted} size={15} /> : null}
    </Pressable>
  );
}

/** A quiet line of explanation or result under the thing it belongs to. */
export function Note({ children, tone }: { children: ReactNode; tone?: string }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return <Text style={[s.note, a, tone ? { color: tone } : null]}>{children}</Text>;
}

/** A small square of a semantic colour, so a kind is readable before its name is read. */
export function Mark({ tone, size = geo.mark }: { tone: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: radius.xs, backgroundColor: tone }} />;
}

export type Segment = { kind: 'stay' | 'leave' | 'pass'; start: string; end?: string; label?: string };

/**
 * The service itself, drawn as one band. Every period is a piece of it, coloured by what it
 * is; what has already happened is at full strength, what is still ahead is held back, and
 * today is a tick of the page's own ink sitting exactly where it falls.
 */
export function ServiceBand({
  periods,
  today,
  height = geo.barH,
  showNow = true,
  radius: r = radius.xs,
  neutral,
}: {
  periods: Segment[];
  today: string;
  height?: number;
  showNow?: boolean;
  radius?: number;
  /** One kind drawn in the page's own grey, so the other kind is the only thing that shows. */
  neutral?: Segment['kind'];
}) {
  const s = useStyles(makeSx);
  // Two hues and no more: إقامة is a quiet neutral that sits on the page, إجازة is the accent and
  // the only real colour in the bar. What has passed is the same two hues held back; what is
  // still ahead is held back further. Today is a thin bright mark, never a third colour.
  // Two hues from the theme and three strengths: what has passed is held back, the period he is
  // in is the only thing at full strength, and what is ahead is a hint of its own colour.
  const tone = (k: Segment['kind'], strength: 'past' | 'now' | 'ahead') => {
    const base = neutral && k === neutral ? colors.surfaceHi : k === 'leave' ? colors.leave : k === 'pass' ? colors.pass : colors.stay;
    const alpha = strength === 'now' ? 'FF' : strength === 'past' ? '99' : '3D';
    return base + alpha;
  };
  const pieces: { key: string; days: number; color: string; edge: boolean }[] = [];
  let passed = 0;
  let total = 0;
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    const end = p.end ?? p.start;
    const len = Math.max(diffDays(p.start, end) + 1, 1);
    total += len;
    const before = diffDays(today, p.start);
    if (before > 0) {
      pieces.push({ key: `${i}-future`, days: len, color: tone(p.kind, 'ahead'), edge: i > 0 && periods[i - 1].kind !== p.kind });
      continue;
    }
    const left = diffDays(today, end);
    if (left >= 0) {
      pieces.push({ key: `${i}-all`, days: len, color: tone(p.kind, 'now'), edge: i > 0 && periods[i - 1].kind !== p.kind });
      passed += len;
      continue;
    }
    const done = Math.max(diffDays(p.start, today) + 1, 0);
    const rest = Math.max(len - done, 0);
    if (done) pieces.push({ key: `${i}-done`, days: done, color: tone(p.kind, 'past'), edge: i > 0 && periods[i - 1].kind !== p.kind });
    if (rest) pieces.push({ key: `${i}-rest`, days: rest, color: tone(p.kind, 'now'), edge: false });
    passed += done;
  }
  const pct = total ? (passed / total) * 100 : 0;
  return (
    <View style={{ height: height + 6, justifyContent: 'center' }}>
      <View style={{ height, flexDirection: 'row', alignItems: 'stretch', borderRadius: Math.min(r, height / 2), overflow: 'hidden' }}>
        {pieces.map((p) => (
          <View
            key={p.key}
            style={{
              flex: p.days,
              backgroundColor: p.color,
              // A hairline of the page colour only where the kind changes: the rotation stays
              // readable without the bar turning into a row of dashes.
              borderStartWidth: p.edge ? 1 : 0,
              borderStartColor: colors.bg,
            }}
          />
        ))}
      </View>
      {showNow && total ? (
        <View
          style={[s.nowTick, { height: height + 6, insetInlineStart: `${Math.min(Math.max(pct, 0), 100)}%` } as ViewStyle]}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

/**
 * The ayah band: the one place the page opens up, full width, no border, warm ground.
 * `top` is the variant that opens the page: flush with the top edge, more air, and a hairline
 * under it so the sentence sits on its own ground and never over anything else.
 */
export function Ayah({
  text,
  source,
  ornament,
  top,
}: {
  text: string;
  source?: string;
  ornament?: boolean;
  /** The page-opening variant: a thin band at the top, two lines at most, a tap opens it in full. */
  top?: boolean;
}) {
  const s = useStyles(makeSx);
  const a = useAlign();
  const { lang } = useApp();
  const [open, setOpen] = useState(false);
  if (!top) {
    return (
      <View style={s.ayah}>
        <Text style={[s.ayahText, a]}>{ornament ? `\uFD3F${text}\uFD3E` : text}</Text>
        {source ? <Text style={[s.ayahSource, a]}>{source}</Text> : null}
      </View>
    );
  }
  // The thin band: small type, two lines at most, the source inline at the end when it fits.
  // It costs the hero almost nothing, and a tap still gives him the whole line.
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.ayahTop, pressed ? { opacity: 0.7 } : null]}
        accessibilityRole="button"
        accessibilityLabel={text}
      >
        <Text style={[s.ayahTextTop, a]} numberOfLines={2} ellipsizeMode="tail">
          {ornament ? `\uFD3F${text}\uFD3E` : text}
          {source ? <Text style={s.ayahSourceInline}>{`  \u00b7  ${source}`}</Text> : null}
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.ayahBackdrop} onPress={() => setOpen(false)}>
          <View style={s.ayahSheet}>
            <Text style={[s.ayahSheetText, a]}>{ornament ? `\uFD3F${text}\uFD3E` : text}</Text>
            {source ? <Text style={[s.ayahSource, a]}>{source}</Text> : null}
            <Text style={[s.ayahSource, a, { marginTop: space.lg }]}>{t(lang, 'closeLbl')}</Text>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

/** A warning or a question that needs an answer, marked by a bar of its own colour. */
export function Notice({ children, tone }: { children: ReactNode; tone?: string }) {
  const s = useStyles(makeSx);
  const a = useAlign();
  return (
    <View style={[s.notice, { borderStartColor: tone ?? colors.stay }]}>
      <Text style={[s.noticeText, a]}>{children}</Text>
    </View>
  );
}

const makeSx = () =>
  StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: space.sm },
  headTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4 },
  headMeta: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },

  section: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xl, marginBottom: space.xs },
  sectionText: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, fontWeight: '700', letterSpacing: 0.4 },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },

  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: geo.entry,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  entryMain: { flex: 1 },
  entryLabel: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body },
  entrySub: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, marginTop: 2 },
  entryValue: { color: colors.text, fontSize: font.value, lineHeight: leading.value, fontWeight: '700', letterSpacing: -0.2 },
  chev: { marginStart: -4 },

  figureValue: { color: colors.text, fontWeight: '800', letterSpacing: -1.5 },
  figureUnit: { color: colors.textDim, fontSize: font.heading, lineHeight: leading.heading, marginTop: 2 },
  figureSub: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },

  signed: { flexDirection: 'row', alignItems: 'center' },

  segRow: { flexDirection: 'row', gap: space.xs },
  segRowCompact: { gap: 2 },
  seg: { flex: 1, minHeight: geo.chipH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: 'transparent' },
  segCompact: { minHeight: 30, flex: 0, paddingHorizontal: geo.chipPadH },
  segText: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body },

  action: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: geo.touch, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  actionText: { flex: 1, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  actionIcon: {},

  note: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },

  nowTick: { position: 'absolute', top: -4, width: 2, backgroundColor: colors.text, borderRadius: 1 },

  ayah: { marginHorizontal: -geo.gutter, paddingHorizontal: geo.gutter + 4, paddingVertical: space.xl, backgroundColor: colors.surface },
  ayahText: { color: colors.text, fontSize: font.title, lineHeight: 38, fontWeight: '600' },
  ayahSource: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },
  ayahTop: {
    marginHorizontal: -geo.gutter,
    marginTop: -space.md,
    paddingHorizontal: geo.gutter + 4,
    paddingVertical: space.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  ayahTextTop: { color: colors.textDim, fontSize: font.label, lineHeight: leading.label + 2, fontWeight: '600' },
  ayahSourceInline: { color: colors.muted, fontSize: font.small, fontWeight: '400' },
  ayahBackdrop: { flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', paddingHorizontal: geo.gutter },
  ayahSheet: { backgroundColor: colors.surface, padding: space.xl, borderRadius: radius.sm },
  ayahSheetText: { color: colors.text, fontSize: font.title, lineHeight: leading.title + 6, fontWeight: '600' },

  notice: { borderStartWidth: 2, paddingStart: space.md, paddingVertical: space.sm, marginTop: space.md },
  noticeText: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small },
});
