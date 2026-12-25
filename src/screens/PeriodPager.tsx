import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { formatDate, formatDateFull, todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { editNoteLine, kindNoteLine } from '../i18n/editNote.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Mark, Note, SectionMark, Segmented, Signed, tabular } from '../ui/system.tsx';
import { Icon } from '../ui/Icon.tsx';
import { usePickDate } from '../ui/DateSheet.tsx';
import { EndSheet } from './EndSheet.tsx';
import { motion } from '../theme/tokens.ts';

const W = 340;

/**
 * The period, one page per period. Swiping right walks back through the periods he has
 * finished, swiping left walks forward; the running period is where it opens.
 *
 * The page says one thing first (which day of the period it is), then the two dates as plain
 * rows he can tap, then the few things he can do to it. No boxes: the thin line under the
 * title is the period's progress, and the chosen kind is the only filled block on the page.
 */
export function PeriodPager() {
  const s = useStyles(makeStyles);
  const { plan, data, current, lang, setCurrentStart, setPeriodDates, switchKind, adjust, endToday, renamePeriodAt } = useApp();
  const a = useAlign();
  const n = useNum();
  const pick = usePickDate();
  const digits = (v: number | string) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const [page, setPage] = useState(Math.max(current, 0));
  const [note, setNote] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ day: string; period: { kind: string; start: string; end?: string } } | null>(null);
  const [endOpen, setEndOpen] = useState(false);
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
    return parts.length ? parts.join(' \u00b7 ') : null;
  };

  return (
    <View style={s.wrap}>
      <SectionMark>{`${t(lang, 'periodWord')} · ${digits(page + 1)} ${t(lang, 'ofN')} ${digits(total)}`}</SectionMark>

      <View style={s.head}>
        <Pressable onPress={() => go(-1)} disabled={page === 0} hitSlop={10} style={s.arrow} accessibilityLabel={t(lang, 'previousLbl')}>
          <Icon name={ar ? 'chevRight' : 'chevLeft'} color={page === 0 ? colors.border : colors.muted} size={16} />
        </Pressable>
        <View style={s.headMid}>
          <Mark tone={tone} />
          <Text style={[s.headKind, { color: tone }]}>{p.name ?? t(lang, p.kind)}</Text>
          <Text style={[s.headRange, tabular]}>
            {formatDate(p.start, lang, false)} {ar ? '\u2190' : '\u2192'} {p.end ? formatDate(p.end, lang, false) : t(lang, 'running')}
          </Text>
        </View>
        <Pressable onPress={() => go(1)} disabled={page === total - 1} hitSlop={10} style={s.arrow} accessibilityLabel={t(lang, 'nextLbl')}>
          <Icon name={ar ? 'chevLeft' : 'chevRight'} color={page === total - 1 ? colors.border : colors.muted} size={16} />
        </Pressable>
      </View>

      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <View style={s.titleRow}>
          <Text style={[s.title, a]}>{title}</Text>
          <Text style={[s.pct, tabular]}>{digits(Math.round(progress * 100))}{ar ? '\u066A' : '%'}</Text>
        </View>
        <View style={s.line}>
          <View style={[s.lineFill, { width: `${Math.max(progress * 100, 1)}%`, backgroundColor: tone }]} />
        </View>

        <Pressable
          style={({ pressed }) => [s.row, pressed ? { opacity: 0.6 } : null]}
          onPress={() => pick(p.start, setStart, t(lang, 'startedOn2'))}
          disabled={!isLogged}
          accessibilityRole="button"
          accessibilityLabel={`${t(lang, 'startedOn2')} ${formatDateFull(p.start, lang, false)}`}
        >
          <Text style={s.rowLabel}>{t(lang, 'startedOn2')}</Text>
          <Text style={[s.rowValue, a, tabular]}>{formatDateFull(p.start, lang, false)}</Text>
          {isLogged ? <Icon name="edit" color={colors.muted} size={14} /> : null}
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.row, s.rowLast, pressed ? { opacity: 0.6 } : null]}
          onPress={() => (isLogged ? setEndOpen(true) : undefined)}
          disabled={!isLogged}
          accessibilityRole="button"
          accessibilityLabel={`${t(lang, 'endsOn2')} ${p.end ? formatDateFull(p.end, lang, false) : t(lang, 'running')}`}
        >
          <Text style={s.rowLabel}>{t(lang, 'endsOn2')}</Text>
          <Text style={[s.rowValue, a, tabular]}>{p.end ? formatDateFull(p.end, lang, false) : t(lang, 'running')}</Text>
          {isLogged ? <Icon name="edit" color={colors.muted} size={14} /> : null}
        </Pressable>

        {isLogged ? (
          <View style={s.nameRow}>
            <Text style={s.rowLabel}>{t(lang, 'cardName')}</Text>
            <NameField value={p.name ?? ''} onCommit={(v) => renamePeriodAt(page, v)} />
          </View>
        ) : null}

        {/* The one action he was looking for: end this period on any day, with what moves shown first. */}
        {isLogged ? <Action label={t(lang, 'endPeriodLbl')} icon="chevRight" strong onPress={() => setEndOpen(true)} /> : null}

        {isLogged ? (
          <View style={s.kindRow}>
            <Text style={s.rowLabel}>{t(lang, 'kindLbl')}</Text>
            <View style={{ width: 168 }}>
              <Segmented
                compact
                value={p.kind}
                options={[
                  { id: 'stay' as const, label: t(lang, 'stay'), tone: colors.stay },
                  { id: 'leave' as const, label: t(lang, 'leave'), tone: colors.leave },
                ]}
                onChange={(k) => {
                  const kk = switchKind(page, k);
                  if (kk) setNote(kindNoteLine(kk, lang, digits));
                }}
              />
            </View>
          </View>
        ) : (
          <Note>{t(lang, 'projectedLbl')}</Note>
        )}

        {isLogged ? (
          <>
            <View style={s.adjustHead}>
              <Text style={s.rowLabel}>{t(lang, 'adjustDaysLbl')}</Text>
            </View>
            <View style={s.adjustBtns}>
              {[-2, -1, 1, 2, 5].map((d) => (
                <Pressable
                  key={d}
                  onPress={() => {
                    if (adjust(page, d)) setNote(adjustNote(d));
                  }}
                  hitSlop={4}
                  style={({ pressed }) => [s.adjustBtn, pressed ? { opacity: 0.55 } : null]}
                >
                  <Signed value={d} style={s.adjustText} digits={digits} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {isLogged && !isCurrent && p.end && diffDays(p.end, today) > 0 ? (
          <Action
            label={t(lang, 'makeCurrent')}
            tone={tone}
            icon="chevRight"
            onPress={() => {
              const need = diffDays(p.end!, today);
              if (adjust(page, need)) setNote(adjustNote(need));
            }}
          />
        ) : null}

        {ask ? (
          <View style={s.askBox}>
            <Text style={[s.askText, a]}>
              {t(lang, 'noRoomBefore')} {t(lang, ask.period.kind === 'stay' ? 'stay' : 'leave')} {formatDate(ask.period.start, lang, false)}
              {ask.period.end ? ` \u2190 ${formatDate(ask.period.end, lang, false)}` : ''}
            </Text>
            <View style={s.askBtns}>
              <Pressable
                onPress={() => {
                  const r = setCurrentStart(ask.day, { confirmDelete: true });
                  setNote(r.ok ? editNoteLine(r.note, lang, digits, (d) => formatDateFull(d, lang, false)) : t(lang, 'editNoRange'));
                  setAsk(null);
                }}
              >
                <Text style={[s.askBtnText, { color: colors.danger }]}>{t(lang, 'removeIt')}</Text>
              </Pressable>
              <Pressable onPress={() => setAsk(null)}>
                <Text style={s.askBtnText}>{t(lang, 'cancel')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {note ? <Note>{note}</Note> : null}

        {isCurrent && running ? (
          <Action label={t(lang, p.kind === 'stay' ? 'endStayToday' : 'endLeaveToday')} icon="chevRight" onPress={endToday} />
        ) : null}
      </Animated.View>

      <EndSheet index={page} visible={endOpen} onClose={() => setEndOpen(false)} />

      <Note>{t(lang, 'swipeHint')}</Note>
    </View>
  );
}


/**
 * The period's name, typed in his own words ("الترحيل والتأهيل في القاعدة"). It is written when he
 * leaves the field, so a rename never lands half-typed in the undo trail, and a name that is
 * emptied falls back to the default إقامة ١ / إجازة ١.
 */
function NameField({ value, onCommit }: { value: string; onCommit(v: string): void }) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  const { lang } = useApp();
  const [text, setText] = useState(value);
  const latest = useRef(value);
  const dirty = useRef(false);
  useEffect(() => {
    setText(value);
    latest.current = value;
    dirty.current = false;
  }, [value]);
  useEffect(
    () => () => {
      if (dirty.current) onCommit(latest.current);
    },
    [],
  );
  return (
    <TextInput
      value={text}
      onChangeText={(v) => {
        setText(v);
        latest.current = v;
        dirty.current = true;
      }}
      onEndEditing={() => {
        if (dirty.current) {
          onCommit(latest.current);
          dirty.current = false;
        }
      }}
      onSubmitEditing={() => {
        if (dirty.current) {
          onCommit(latest.current);
          dirty.current = false;
        }
      }}
      placeholder={t(lang, 'cardNamePh')}
      placeholderTextColor={colors.muted}
      accessibilityLabel={t(lang, 'cardName')}
      style={[s.nameInput, a]}
    />
  );
}

const makeStyles = () =>
  StyleSheet.create({
    wrap: { marginTop: space.md },
    head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
    arrow: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    headMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
    headKind: { fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    headRange: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: space.sm },
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '800', letterSpacing: -0.5, flex: 1 },
    pct: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginBottom: 8 },
    line: { height: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden', marginTop: space.sm, borderRadius: radius.xs },
    lineFill: { height: 3 },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowLast: {},
    rowLabel: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    nameInput: { flex: 1, color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600', paddingVertical: space.sm },
    rowValue: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600', flex: 1 },
    kindRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46 },
    adjustHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
    adjustBtns: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    adjustBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },
    adjustText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    askBox: { marginTop: space.md, paddingInlineStart: space.md, borderStartWidth: 2, borderStartColor: colors.danger },
    askText: { color: colors.text, fontSize: font.small, lineHeight: leading.small },
    askBtns: { flexDirection: 'row', gap: space.xl, marginTop: space.sm },
    askBtnText: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  });
