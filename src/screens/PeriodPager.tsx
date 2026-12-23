import { useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { formatDate, formatDateFull, todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { editNoteLine, kindNoteLine } from '../i18n/editNote.ts';
import { Bar, Card, Chip, Label, SectionTitle, useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Icon } from '../ui/Icon.tsx';
import { pickDate } from '../ui/DateField.tsx';
import { motion } from '../theme/tokens.ts';

const W = 340;

/**
 * The period card, one period per page. Swiping right walks back through the periods he has
 * finished, swiping left walks forward; the running period is where the card opens. Every page
 * carries the same controls, so a period can be reshaped from wherever he lands on it.
 */
export function PeriodPager() {
  const s = useStyles(makeStyles);
  const { plan, data, current, lang, setCurrentStart, setCurrentEnd, setPeriodDates, switchKind, adjust, endToday } = useApp();
  const a = useAlign();
  const n = useNum();
  const digits = (v: number | string) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const [page, setPage] = useState(Math.max(current, 0));
  const [note, setNote] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ day: string; period: { kind: string; start: string; end?: string } } | null>(null);
  const x = useRef(new Animated.Value(0)).current;
  const pageRef = useRef(page);
  pageRef.current = page;

  if (!plan || !data.settings) return null;
  const total = plan.periods.length;
  const go = (dir: -1 | 1) => {
    const next = pageRef.current + dir;
    if (next < 0 || next >= total) {
      Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 9, tension: 70 }).start();
      return;
    }
    Animated.timing(x, { toValue: dir === 1 ? -W : W, duration: motion.fast, useNativeDriver: true }).start(() => {
      setPage(next);
      pageRef.current = next;
      setNote(null);
      setAsk(null);
      x.setValue(dir === 1 ? W : -W);
      Animated.timing(x, { toValue: 0, duration: motion.base, useNativeDriver: true }).start();
    });
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => x.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        if (g.dx > 60) go(-1);
        else if (g.dx < -60) go(1);
        else Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 9, tension: 70 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 9, tension: 70 }).start(),
    }),
  ).current;

  const p = plan.periods[Math.min(page, total - 1)];
  const isCurrent = page === current;
  const isLogged = page < data.log.length;
  // The plan fills in a projected end for the running period, so the log is what says whether it is open.
  const running = data.log[page] ? data.log[page].end === undefined : false;
  const tone = p.kind === 'stay' ? colors.stay : colors.leave;
  const len = p.end ? diffDays(p.start, p.end) + 1 : p.kind === 'stay' ? data.settings.stayDays : data.settings.leaveDays;
  const dayNo = isCurrent ? diffDays(p.start, today) + 1 : 0;
  const progress = isCurrent ? Math.min(Math.max(dayNo / Math.max(len, 1), 0), 1) : p.end && diffDays(p.end, today) > 0 ? 1 : 0;
  const future = diffDays(today, p.start) > 0;
  const title = isCurrent
    ? `${t(lang, 'todayIs')} ${digits(dayNo)} ${t(lang, 'ofN')} ${digits(len)}`
    : future
      ? `${t(lang, 'startsInLbl')} ${digits(diffDays(today, p.start))} ${t(lang, 'daysUnit')}`
      : `${t(lang, 'finishedLbl')} · ${digits(len)} ${t(lang, 'daysUnit')}`;

  const setStart = (v: string) => {
    if (isCurrent) {
      const r = setCurrentStart(v);
      if (r.ok) {
        setAsk(null);
        setNote(editNoteLine(r.note, lang, digits, (d) => formatDateFull(d, lang, false)));
      } else if (r.reason === 'confirm') {
        setAsk({ day: v, period: r.deletes.period });
      } else {
        setNote(t(lang, 'editNoRange'));
      }
      return;
    }
    const shift = diffDays(p.start, v);
    if (setPeriodDates(page, v, p.end!)) setNote(pastNote(shift));
    else setNote(t(lang, 'editNoRange'));
  };

  const setEnd = (v: string) => {
    if (isCurrent) {
      const r = setCurrentEnd(v);
      setNote(r.ok ? editNoteLine(r.note, lang, digits, (d) => formatDateFull(d, lang, false)) : t(lang, 'editNoRange'));
      return;
    }
    const shift = diffDays(p.end!, v);
    if (setPeriodDates(page, p.start, v)) setNote(pastNote(shift));
    else setNote(t(lang, 'editNoRange'));
  };

  /** True when adding `days` to this page would put today inside it. */
  const reachesToday = (days: number) => !!p.end && diffDays(today, addDays(p.end, days)) >= 0;

  const adjustNote = (days: number): string | null => {
    const line = pastNote(days);
    if (!reachesToday(days)) return line;
    return line ? `${line} \u00b7 ${t(lang, 'nowCurrent')}` : t(lang, 'nowCurrent');
  };

  const pastNote = (days: number): string | null => {
    const parts: string[] = [];
    const count = Math.max(total - page - 1, 0);
    if (count > 0 && days !== 0) {
      const noun = ar ? t(lang, count >= 2 && count <= 10 ? 'periodsWord' : 'periodWord') : t(lang, count === 1 ? 'periodWord' : 'periodsWord');
      const later = t(lang, 'laterWord');
      const tail = `${t(lang, 'byWord')} ${digits(Math.abs(days))} ${t(lang, 'daysPlural')}`;
      parts.push(ar ? `${t(lang, 'movedWord')} ${digits(count)} ${noun} ${later} ${tail}` : `${t(lang, 'movedWord')} ${digits(count)} ${later} ${noun} ${tail}`);
    }
    const cur = plan!.periods[current];
    if (cur && days !== 0) parts.push(`${t(lang, 'currentStartsNow')} ${formatDateFull(addDays(cur.start, days), lang, false)}`);
    return parts.length ? parts.join(' · ') : null;
  };

  return (
    <Card accent={tone}>
      <View style={s.pagerHead}>
        <Pressable onPress={() => go(-1)} disabled={page === 0} hitSlop={8} style={[s.pagerArrow, page === 0 ? s.pagerOff : null]} accessibilityLabel={t(lang, 'previousLbl')}>
          <Icon name={ar ? 'chevRight' : 'chevLeft'} color={page === 0 ? colors.border : colors.textDim} size={16} />
        </Pressable>
        <View style={s.pagerMid}>
          <Text style={[s.pagerKind, { color: tone }]}>{t(lang, p.kind)}</Text>
          <Text style={s.pagerCount}>
            {digits(page + 1)} {t(lang, 'ofN')} {digits(total)}
          </Text>
        </View>
        <Pressable onPress={() => go(1)} disabled={page === total - 1} hitSlop={8} style={[s.pagerArrow, page === total - 1 ? s.pagerOff : null]} accessibilityLabel={t(lang, 'nextLbl')}>
          <Icon name={ar ? 'chevLeft' : 'chevRight'} color={page === total - 1 ? colors.border : colors.textDim} size={16} />
        </Pressable>
      </View>

      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <View style={s.progressHead}>
          <SectionTitle>{t(lang, 'periodProgressLbl')}</SectionTitle>
          <Text style={[s.pct, { color: tone }]}>{digits(Math.round(progress * 100))}%</Text>
        </View>
        <Bar value={progress} color={tone} />
        <Text style={[s.title, a]}>{title}</Text>

        <View style={s.dates}>
          <Pressable style={s.dateBox} onPress={() => pickDate(p.start, setStart)} disabled={!isLogged}>
            <View style={s.dateHead}>
              <Text style={s.small}>{t(lang, 'startedOn2')}</Text>
              {isLogged ? <Icon name="edit" color={tone} size={14} /> : null}
            </View>
            <Text style={s.dateVal}>{formatDateFull(p.start, lang, false)}</Text>
          </Pressable>
          <Pressable style={s.dateBox} onPress={() => (p.end ? pickDate(p.end, setEnd) : undefined)} disabled={!isLogged || !p.end}>
            <View style={s.dateHead}>
              <Text style={s.small}>{t(lang, 'endsOn2')}</Text>
              {isLogged && p.end ? <Icon name="edit" color={tone} size={14} /> : null}
            </View>
            <Text style={s.dateVal}>{p.end ? formatDateFull(p.end, lang, false) : t(lang, 'running')}</Text>
          </Pressable>
        </View>

        {isLogged ? (
          <View style={s.kindRow}>
            <Text style={s.small}>{t(lang, 'kindLbl')}</Text>
            <View style={s.kindChips}>
              {(['stay', 'leave'] as const).map((k) => {
                const on = p.kind === k;
                const kt = k === 'stay' ? colors.stay : colors.leave;
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      const kk = switchKind(page, k);
                      if (kk) setNote(kindNoteLine(kk, lang, digits));
                    }}
                    style={[s.kindChip, on ? { backgroundColor: kt + '2A', borderColor: kt } : null]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[s.kindText, on ? { color: kt } : null]}>{t(lang, k)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <Text style={[s.tiny, a, { marginTop: space.sm }]}>{t(lang, 'projectedLbl')}</Text>
        )}

        {isLogged ? (
          <View style={s.chips}>
            {[-2, -1, 1, 2, 5].map((d) => (
              <Chip
                key={d}
                flex={1}
                label={`${d > 0 ? '+' : '\u2212'}${digits(Math.abs(d))}`}
                onPress={() => {
                  if (adjust(page, d)) setNote(adjustNote(d));
                }}
              />
            ))}
          </View>
        ) : null}

        {isLogged && !isCurrent && p.end && diffDays(p.end, today) > 0 ? (
          <View style={{ marginTop: space.sm }}>
            <Chip
              tone={tone}
              label={t(lang, 'makeCurrent')}
              onPress={() => {
                const need = diffDays(p.end!, today);
                if (adjust(page, need)) setNote(adjustNote(need));
              }}
            />
          </View>
        ) : null}

        {ask ? (
          <View style={s.askBox}>
            <Text style={[s.askText, a]}>
              {t(lang, 'noRoomBefore')} {t(lang, ask.period.kind === 'stay' ? 'stay' : 'leave')} {formatDate(ask.period.start, lang, false)}
              {ask.period.end ? ` \u2190 ${formatDate(ask.period.end, lang, false)}` : ''}
            </Text>
            <View style={s.askBtns}>
              <Chip
                tone={colors.danger}
                label={t(lang, 'removeIt')}
                onPress={() => {
                  const r = setCurrentStart(ask.day, { confirmDelete: true });
                  setNote(r.ok ? editNoteLine(r.note, lang, digits, (d) => formatDateFull(d, lang, false)) : t(lang, 'editNoRange'));
                  setAsk(null);
                }}
              />
              <Chip label={t(lang, 'cancel')} onPress={() => setAsk(null)} />
            </View>
          </View>
        ) : null}

        {note ? <Text style={[s.note, a]}>{note}</Text> : null}

        {isCurrent && running ? (
          <View style={{ marginTop: space.sm }}>
            <Chip label={t(lang, p.kind === 'stay' ? 'endStayToday' : 'endLeaveToday')} onPress={endToday} />
          </View>
        ) : null}
      </Animated.View>

      <Text style={[s.tiny, a, { marginTop: space.sm, textAlign: 'center' }]}>{t(lang, 'swipeHint')}</Text>
    </Card>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  pagerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  pagerArrow: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  pagerOff: { opacity: 0.4 },
  pagerMid: { alignItems: 'center' },
  pagerKind: { fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
  pagerCount: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, marginTop: 2 },
  progressHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.xs },
  pct: { fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs },
  tiny: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
  small: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
  title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginTop: space.sm },
  dates: { flexDirection: 'row', gap: space.sm, marginVertical: space.md },
  dateBox: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.sm, borderColor: colors.border, borderWidth: 1 },
  dateHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateVal: { color: colors.text, fontSize: font.value, lineHeight: leading.value, fontWeight: '700', marginTop: 3 },
  kindRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  kindChips: { flexDirection: 'row', gap: 6 },
  kindChip: { paddingHorizontal: space.md, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, minHeight: 30, justifyContent: 'center' },
  kindText: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 6, marginTop: space.md },
  askBox: { marginTop: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger + '66' },
  askText: { color: colors.text, fontSize: font.small, lineHeight: leading.small },
  askBtns: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  note: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },
});
