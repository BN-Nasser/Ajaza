import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ISODate } from '../engine/dates.ts';
import { formatDate } from '../format.ts';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { Icon } from './Icon.tsx';
import { colors } from '../theme/colors.ts';
import { font, leading, space } from '../theme/tokens.ts';
import { useAlign, useNum, useStyles } from './common.tsx';
import { tabular } from './system.tsx';
import { usePickDate } from './DateSheet.tsx';

/** A date he can change: the label above, the date under it, a rule under that. */
export function DateField({ label, value, onChange }: { label: string; value: ISODate; onChange(v: ISODate): void }) {
  const { lang } = useApp();
  const s = useStyles(makeS);
  const a = useAlign();
  const pickDate = usePickDate();
  return (
    <Pressable style={({ pressed }) => [s.field, pressed ? { opacity: 0.6 } : null]} onPress={() => pickDate(value, onChange, label)} accessibilityRole="button" accessibilityLabel={`${label} ${formatDate(value, lang)}`}>
      <View style={s.main}>
        <Text style={[s.label, a]}>{label}</Text>
        <Text style={[s.value, a, tabular]}>{formatDate(value, lang)}</Text>
      </View>
      <Icon name="edit" color={colors.muted} size={15} />
    </Pressable>
  );
}

/** A number he can change by one, with the figure set large between the two sides. */
export function NumberStepper({ label, value, onChange, min = 1, max = 365 }: { label: string; value: number; onChange(v: number): void; min?: number; max?: number }) {
  const { lang } = useApp();
  const s = useStyles(makeS);
  const a = useAlign();
  const n = useNum();
  return (
    <View style={s.field}>
      <View style={s.main}>
        <Text style={[s.label, a]}>{label}</Text>
        <Text style={[s.value, a, tabular]}>
          {n(value)} {t(lang, 'daysUnit')}
        </Text>
      </View>
      <View style={s.steppers}>
        <Pressable onPress={() => onChange(Math.max(min, value - 1))} style={s.step} hitSlop={6} accessibilityLabel={t(lang, 'removeLbl')}>
          <Icon name="minus" color={colors.textDim} size={16} />
        </Pressable>
        <Pressable onPress={() => onChange(Math.min(max, value + 1))} style={s.step} hitSlop={6} accessibilityLabel={t(lang, 'addLbl')}>
          <Icon name="plus" color={colors.textDim} size={16} />
        </Pressable>
      </View>
    </View>
  );
}

const makeS = () =>
  StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  main: { flex: 1 },
  label: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
  value: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600', marginTop: 2 },
  steppers: { flexDirection: 'row', gap: space.sm },
  step: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: 4 },
});
