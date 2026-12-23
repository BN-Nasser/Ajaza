import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { active } from '../theme/direction.ts';
import { useApp } from '../state/AppContext.tsx';
import { num } from '../num.ts';
import { Icon, type IconName } from './Icon.tsx';

/**
 * Builds a screen's style sheet from the palette that is live right now, and rebuilds it when
 * the appearance changes. Screens call `const s = useStyles(makeStyles)`.
 */
export function useStyles<T>(make: () => T): T {
  const { themeKey } = useApp();
  return useMemo(make, [themeKey]);
}

export function useAlign(): TextStyle {
  const { lang } = useApp();
  return { textAlign: lang === 'ar' ? 'right' : 'left', writingDirection: lang === 'ar' ? 'rtl' : 'ltr' };
}

/** Digits for display, following the user's numerals choice. */
export function useNum(): (v: number | string) => string {
  const { numerals } = useApp();
  return (v) => num(v, numerals);
}

export function Card({ children, accent, style }: { children: ReactNode; accent?: string; style?: StyleProp<ViewStyle> }) {
  const s = useStyles(makeStyles);
  const d = active;
  const shape: ViewStyle =
    d.cardStyle === 'rule'
      ? {
          backgroundColor: 'transparent',
          borderWidth: 0,
          borderBottomWidth: d.borderWidth,
          borderColor: colors.border,
          borderRadius: 0,
          shadowOpacity: 0,
          elevation: 0,
          paddingHorizontal: 0,
          paddingVertical: space.md,
        }
      : d.cardStyle === 'outline'
        ? {
            backgroundColor: 'transparent',
            borderWidth: d.borderWidth,
            borderColor: colors.borderHi,
            borderRadius: d.radiusCard,
            shadowOpacity: 0,
            elevation: 0,
          }
        : {
            backgroundColor: colors.surface,
            borderWidth: 0,
            borderRadius: d.radiusCard,
            shadowOpacity: d.shadow,
          };
  return (
    <View style={[s.card, shape, accent && d.accentBar ? { borderStartColor: accent, borderStartWidth: d.accentBar } : null, style]}>
      {children}
    </View>
  );
}

/** The small quiet line above a block of numbers. */
export function SectionTitle({ children }: { children: ReactNode }) {
  const s = useStyles(makeStyles);
  const { lang } = useApp();
  const a = useAlign();
  return <Text style={[s.section, a, lang === 'en' ? { letterSpacing: 0.6 } : null]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  return <Text style={[s.label, a]}>{children}</Text>;
}

export function Value({ children, size = font.value, color = colors.text }: { children: ReactNode; size?: number; color?: string }) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  return <Text style={[s.value, a, { fontSize: size, color }]}>{children}</Text>;
}

export function Chip({ label, onPress, tone, flex }: { label: ReactNode; onPress?: () => void; tone?: string; flex?: number }) {
  const s = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.chip,
        { borderRadius: active.radiusChip, minHeight: active.chipH },
        flex ? { flex } : null,
        tone ? { borderColor: tone, backgroundColor: tone + '22' } : null,
        pressed ? { opacity: 0.6 } : null,
      ]}
    >
      {typeof label === 'string' ? <Text style={[s.chipText, tone ? { color: tone } : null]}>{label}</Text> : label}
    </Pressable>
  );
}

/** A slim progress track with a soft lit fill. `value` is 0..1. */
export function Bar({ value, color, height = geo.barH, track = colors.surfaceAlt }: { value: number; color: string; height?: number; track?: string }) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View
        style={{
          width: `${v > 0 ? Math.max(v * 100, 1.5) : 0}%`,
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: color,
          shadowColor: color,
          shadowOpacity: 0.7,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 0 },
        }}
      />
    </View>
  );
}

export function Divider() {
  const s = useStyles(makeStyles);
  return <View style={s.divider} />;
}

/**
 * The one shape an empty screen takes: a quiet mark, a line saying what is missing,
 * a line saying what to do, and at most one button that does it.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  return (
    <View style={s.empty}>
      <View style={s.emptyMark}>
        <Icon name={icon} color={colors.muted} size={26} strokeWidth={1.7} />
      </View>
      <Text style={[s.emptyTitle, a]}>{title}</Text>
      {body ? <Text style={[s.emptyBody, a]}>{body}</Text> : null}
      {action ? <View style={s.emptyAction}>{action}</View> : null}
    </View>
  );
}

export const common = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gap: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

const makeStyles = () =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: geo.cardRadius,
    padding: geo.cardPad,
    marginBottom: geo.cardGap,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  section: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
  label: { color: colors.muted, fontSize: font.label, lineHeight: leading.label, marginBottom: space.xs },
  value: { fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: space.md },
  chip: {
    backgroundColor: colors.bg,
    borderColor: colors.borderHi,
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: geo.chipH,
    paddingVertical: space.sm,
    paddingHorizontal: geo.chipPadH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipDir: { borderRadius: 14, minHeight: 36 },
  chipText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyMark: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.md,
  },
  emptyTitle: { color: colors.text, fontSize: font.heading, lineHeight: leading.heading, fontWeight: '700' },
  emptyBody: { color: colors.muted, fontSize: font.body, lineHeight: leading.body, marginTop: space.xs, textAlign: 'center' },
  emptyAction: { marginTop: space.md },
});
