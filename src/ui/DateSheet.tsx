import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { monthGrid, shiftMonth } from '../calendar/grid.ts';
import { isFriday } from '../calendar/holidays.ts';
import { toHijri, HIJRI_MONTHS_AR, HIJRI_MONTHS_EN } from '../calendar/hijri.ts';
import { GREG_MONTHS, WEEKDAYS } from '../calendar/names.ts';
import { todayISO } from '../format.ts';
import { Icon } from './Icon.tsx';
import { useAlign, useNum, useStyles } from './common.tsx';
import type { ISODate } from '../engine/dates.ts';

/**
 * The app's own calendar, drawn in the app's own colours.
 *
 * Every date edit goes through this sheet instead of the phone's system dialog: the system
 * dialog is a separate native window, it can be missing from a build, and when it fails it
 * fails silently, so a tap looks like it did nothing. This one is plain views, so if the app
 * is on screen, it opens. One tap on a day applies it and closes.
 */

type Ask = { value: ISODate; onPick(v: ISODate): void; title?: string };
type Opener = (value: ISODate, onPick: (v: ISODate) => void, title?: string) => void;

const SheetCtx = createContext<Opener | null>(null);

export function DateSheetHost({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const open: Opener = (value, onPick, title) => setAsk({ value, onPick, title });
  return (
    <SheetCtx.Provider value={open}>
      <View style={{ flex: 1 }}>
        {children}
        {ask ? <DateSheet ask={ask} onClose={() => setAsk(null)} /> : null}
      </View>
    </SheetCtx.Provider>
  );
}

/** `const pickDate = usePickDate()` then `pickDate('2027-01-04', (v) => ...)`. */
export function usePickDate(): Opener {
  const open = useContext(SheetCtx);
  if (!open) throw new Error('DateSheetHost is missing');
  return open;
}

export function DateSheet({ ask, onClose }: { ask: Ask; onClose(): void }) {
  const s = useStyles(makeStyles);
  const { lang } = useApp();
  const a = useAlign();
  const n = useNum();
  const insets = useSafeAreaInsets();
  const ar = lang === 'ar';
  const today = todayISO();
  const [ym, setYm] = useState(() => ({ y: Number(ask.value.slice(0, 4)), m: Number(ask.value.slice(5, 7)) }));
  const weeks = useMemo(() => monthGrid(ym.y, ym.m), [ym.y, ym.m]);
  const hm = ar ? HIJRI_MONTHS_AR : HIJRI_MONTHS_EN;

  const first = weeks[0].find(Boolean) ?? ask.value;
  const last = weeks[weeks.length - 1].filter(Boolean).pop() ?? first;
  const h1 = toHijri(first);
  const h2 = toHijri(last);
  const hijri =
    h1.month === h2.month
      ? `${hm[h1.month - 1]} ${n(h1.year)}`
      : `${hm[h1.month - 1]} - ${hm[h2.month - 1]} ${n(h2.year)}`;

  const take = (d: ISODate) => {
    ask.onPick(d);
    onClose();
  };

  const jumpToday = () => {
    setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) });
  };

  return (
    <View style={[s.overlay, { direction: ar ? 'rtl' : 'ltr' }]} testID="date-sheet">
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel={t(lang, 'cancel')} />
      <View style={[s.panel, { paddingBottom: space.xl + insets.bottom }]}>
        <View style={s.head}>
          <Text style={s.title}>{ask.title ?? t(lang, 'pickDayTitle')}</Text>
          <Pressable onPress={onClose} style={s.close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t(lang, 'cancel')}>
            <Text style={s.closeText}>{t(lang, 'cancel')}</Text>
          </Pressable>
        </View>

        <View style={s.monthRow}>
          <Pressable onPress={() => setYm((v) => shiftMonth(v, -1))} style={s.arrow} hitSlop={8} accessibilityRole="button" accessibilityLabel={t(lang, 'prevMonthLbl')}>
            <Icon name={ar ? 'chevRight' : 'chevLeft'} color={colors.text} size={18} />
          </Pressable>
          <View style={s.monthMid}>
            <Text style={s.month}>
              {GREG_MONTHS[lang][ym.m - 1]} {n(ym.y)}
            </Text>
            <Text style={s.hijri}>{hijri}</Text>
          </View>
          <Pressable onPress={() => setYm((v) => shiftMonth(v, 1))} style={s.arrow} hitSlop={8} accessibilityRole="button" accessibilityLabel={t(lang, 'nextMonthLbl')}>
            <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.text} size={18} />
          </Pressable>
        </View>

        <View style={s.row}>
          {WEEKDAYS[lang].map((w, i) => (
            <Text key={w} style={[s.wd, i === 6 ? { color: colors.stay } : null]} numberOfLines={1}>
              {w}
            </Text>
          ))}
        </View>

        {weeks.map((week, wi) => (
          <View key={wi} style={s.row}>
            {week.map((d, di) => {
              if (!d) return <View key={di} style={s.cell} />;
              const on = d === ask.value;
              const isToday = d === today;
              const fri = isFriday(d);
              return (
                <Pressable
                  key={d}
                  onPress={() => take(d)}
                  style={s.cell}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(lang, 'pickDayTitle') + ' ' + d}
                  testID={'day-' + d}
                >
                  <View style={[s.day, on ? s.dayOn : null, isToday ? s.dayToday : null]}>
                    <Text style={[s.num, fri ? { color: colors.stay } : null, on ? s.numOn : null]}>{n(Number(d.slice(8)))}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}

        <View style={s.foot}>
          <Pressable onPress={() => take(today)} style={s.todayBtn} accessibilityRole="button">
            <Text style={s.todayText}>{t(lang, 'todayBtn')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    overlay: { position: 'absolute', top: 0, start: 0, end: 0, bottom: 0, justifyContent: 'flex-end', elevation: 24, zIndex: 24 },
    backdrop: { position: 'absolute', top: 0, start: 0, end: 0, bottom: 0, backgroundColor: '#000000B3' },
    panel: {
      backgroundColor: colors.surface,
      borderTopColor: colors.borderHi,
      borderTopWidth: StyleSheet.hairlineWidth,
      padding: space.lg,
      paddingBottom: space.xl,
    },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.3 },
    close: { paddingVertical: 4, paddingHorizontal: 6 },
    closeText: { color: colors.muted, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
    arrow: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    monthMid: { alignItems: 'center' },
    month: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700' },
    hijri: { color: colors.muted, fontSize: font.label, lineHeight: leading.label, marginTop: 1 },
    row: { flexDirection: 'row' },
    wd: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, paddingVertical: 6 },
    cell: { flex: 1, padding: 2 },
    day: { height: 42, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
    dayOn: { backgroundColor: colors.accent, borderBottomColor: colors.accent },
    dayToday: { borderBottomColor: colors.text },
    num: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600' },
    numOn: { color: colors.onAccent, fontWeight: '700' },
    foot: { flexDirection: 'row', marginTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    todayBtn: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    todayText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  });
