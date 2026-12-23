import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/colors.ts';
import { font, radius } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { Bar, Card, Chip, EmptyState, SectionTitle, Value, useAlign, useNum, useStyles } from '../ui/common.tsx';
import { t } from '../i18n/strings.ts';
import { formatDate, formatDateFull, todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { homeSummary } from '../home.ts';
import { finishedPeriods, netAdjustment } from '../engine/history.ts';
import { editNoteLine, kindNoteLine } from '../i18n/editNote.ts';
import { quoteForDay } from '../quotes/pick.ts';
import { Icon } from '../ui/Icon.tsx';
import { pickDate } from '../ui/DateField.tsx';
import { UpdateScreen } from './UpdateScreen.tsx';
import { PeriodPager } from './PeriodPager.tsx';
import { SURAH_AR, SURAH_EN } from '../quotes/surahs.ts';
import { monthsDays } from '../engine/span.ts';
import { ramadanAround } from '../calendar/ramadan.ts';
import { planSummary } from '../share/summary.ts';

const SIZE = 190;
const STROKE = 14;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const MINI_R = 8.5;
const MINI_C = 2 * Math.PI * MINI_R;

export function HomeScreen() {
  const s2 = useStyles(makeStyles);
  const {
    lang, plan, data, current, adjust, adjustCurrent, resetCurrent, resetPeriod, endToday,
    setCurrentStart, setCurrentEnd, switchKind, setPeriodDates, updater: up, boundary, acceptBoundary, setTab,
  } = useApp();
  const [pick, setPick] = useState<number | null>(null);
  const [dateMsg, setDateMsg] = useState<string | null>(null);
  const [pastMsg, setPastMsg] = useState<string | null>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const [askDelete, setAskDelete] = useState<{ day: string; period: { kind: string; start: string; end?: string } } | null>(null);
  const [showUpdates, setShowUpdates] = useState(false);
  const a = useAlign();
  const n = useNum();
  const digits = (v: number | string, _ar?: boolean) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const hasUpdate = up.state === 'available' || up.state === 'downloading' || up.state === 'verifying' || up.state === 'installing' || up.state === 'needPermission';
  if (!plan || !data.settings) {
    return (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <EmptyState
          icon="calendar"
          title={t(lang, 'emptyHomeTitle')}
          body={t(lang, 'emptyHomeBody')}
          action={<Chip label={t(lang, 'goSettings')} tone={colors.leave} onPress={() => setTab('settings')} />}
        />
      </ScrollView>
    );
  }
  const s = data.settings;
  const h = homeSummary(plan, s, today);
  const totalDays = diffDays(s.startDate, s.endDate) + 1;
  const q = quoteForDay(today);
  const st = h.state;
  const cur = current >= 0 ? plan.periods[current] : null;
  const net = cur ? netAdjustment(s, cur) : 0;
  const tone = st.phase === 'in' ? (st.kind === 'stay' ? colors.stay : colors.leave) : colors.border;
  const span = monthsDays(today, s.endDate);
  const ram = ramadanAround(today);
  const leaves = plan.periods.map((p, i) => ({ p, i })).filter((x) => x.p.kind === 'leave' && x.p.end! >= today).slice(0, 3);

  // Any period that already finished can be reopened and given extra days, not just the one before today.
  const finished = finishedPeriods(plan, current);
  const selIndex = pick ?? (finished.length ? finished[finished.length - 1].index : null);
  const sel = finished.find((f) => f.index === selIndex) ?? null;
  const selTone = sel ? (sel.period.kind === 'stay' ? colors.stay : colors.leave) : colors.border;
  const selNet = sel ? netAdjustment(s, sel.period) : 0;
  const selLen = sel ? diffDays(sel.period.start, sel.period.end!) + 1 : 0;
  const arrow = ar ? 'arrowLeft' : 'arrowRight';

  // One line after reshaping a past period: what moved, and where the current period starts now.
  const pastShift = (index: number, days: number): string | null => {
    const parts: string[] = [];
    const count = Math.max(plan.periods.length - index - 1, 0);
    if (count > 0 && days !== 0) {
      const noun =
        ar
          ? t(lang, count >= 2 && count <= 10 ? 'periodsWord' : 'periodWord')
          : t(lang, count === 1 ? 'periodWord' : 'periodsWord');
      const later = t(lang, 'laterWord');
      const tail = `${t(lang, 'byWord')} ${digits(Math.abs(days))} ${t(lang, 'daysPlural')}`;
      parts.push(
        ar
          ? `${t(lang, 'movedWord')} ${digits(count)} ${noun} ${later} ${tail}`
          : `${t(lang, 'movedWord')} ${digits(count)} ${later} ${noun} ${tail}`,
      );
    }
    if (cur && days !== 0) parts.push(`${t(lang, 'currentStartsNow')} ${formatDateFull(addDays(cur.start, days), lang, false)}`);
    return parts.length ? parts.join(' \u00b7 ') : null;
  };

  let title = '';
  let sub = '';
  let top = '';
  if (st.phase === 'before') title = `${t(lang, 'beforeStart')} ${digits(st.startsIn)} ${t(lang, 'daysUnit')}`;
  else if (st.phase === 'after') title = t(lang, 'finished');
  else {
    top = `${t(lang, 'todayIs')} ${digits(st.dayNo)} ${t(lang, 'ofN')} ${digits(st.length)}`;
    if (st.changeIn !== null && st.changeOn) {
      title = `${t(lang, st.kind === 'stay' ? 'nextLeaveIn' : 'returnIn')} ${digits(st.changeIn)} ${t(lang, 'daysUnit')}`;
      sub = `${t(lang, st.kind === 'stay' ? 'startsOn' : 'returnsOn')} ${formatDate(st.changeOn, lang, false)}`;
    } else title = t(lang, 'noMore');
  }

  const surahNum = q.kind === 'verse' ? Number(q.ref.split(':')[0]) : 0;
  const surah = q.kind === 'verse' ? (ar ? SURAH_AR : SURAH_EN)[surahNum] : '';
  const share = () => {
    void Share.share({ message: planSummary(data, plan, today, lang) }).catch(() => {});
  };

  return (
    <>
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
      <View style={s2.top}>
        <View style={s2.brand}>
          <View style={s2.mark}>
            <Icon name="crescent" color={colors.leave} size={16} />
          </View>
          <View>
            <Text style={[s2.app, a]}>{t(lang, 'appName')}</Text>
            <Text style={[s2.brandSub, a]}>{t(lang, 'sharePlanTitle')}</Text>
          </View>
        </View>
        <View style={s2.topActions}>
          <Pressable onPress={share} style={s2.iconBtn} accessibilityLabel={t(lang, 'sharePlan')}>
            <Icon name="share" color={colors.muted} size={19} />
          </Pressable>
          {hasUpdate ? (
            up.state === 'downloading' || up.state === 'verifying' ? (
              <Pressable onPress={() => setShowUpdates(true)} style={s2.updPill} accessibilityLabel={t(lang, 'updateAvail')}>
                <Svg width={22} height={22}>
                  <Circle cx={11} cy={11} r={MINI_R} stroke={colors.surfaceAlt} strokeWidth={2.5} fill="none" />
                  <Circle
                    cx={11}
                    cy={11}
                    r={MINI_R}
                    stroke={colors.leave}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${Math.max((up.state === 'verifying' ? 1 : up.progress) * MINI_C, 0.001)} ${MINI_C}`}
                    transform="rotate(-90 11 11)"
                  />
                </Svg>
                <Text style={s2.updPct}>{Math.round((up.state === 'verifying' ? 1 : up.progress) * 100)}%</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => setShowUpdates(true)} style={s2.upd} accessibilityLabel={t(lang, 'updateAvail')}>
                <Icon name="download" color={colors.leave} size={20} />
                {up.state === 'available' ? <View style={s2.dot} /> : null}
              </Pressable>
            )
          ) : null}
        </View>
      </View>

      {boundary ? (
        <Card accent={colors.leave}>
          <Text style={[s2.title, a]}>{t(lang, 'checkinTitle')}</Text>
          <Text style={[s2.small, a, { marginTop: 6 }]}>
            {t(lang, 'checkinBody')} {t(lang, boundary.kind)} · {t(lang, 'dayOf')} {digits(boundary.dayNo)} {t(lang, 'ofN')} {digits(boundary.length)}
          </Text>
          <View style={[s2.chips, { marginTop: 10 }]}>
            <Chip flex={1} tone={colors.leave} label={t(lang, 'checkinYes')} onPress={acceptBoundary} />
            <Chip flex={1} label={t(lang, 'checkinFix')} onPress={() => setTab('log')} />
          </View>
        </Card>
      ) : null}

      <View style={s2.ringBox}>
        <Svg width={SIZE} height={SIZE}>
          <Defs>
            <LinearGradient id="svc" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.stay} />
              <Stop offset="1" stopColor={colors.leave} />
            </LinearGradient>
          </Defs>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R + STROKE / 2 + 3} stroke={colors.border} strokeWidth={1} fill="none" />
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.surfaceAlt} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke="url(#svc)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${Math.max(h.progress * C, 0.001)} ${C}`}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <View style={s2.ringText} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <Text style={s2.big}>{digits(Math.round(h.progress * 100))}</Text>
            <Text style={s2.pctSign}>%</Text>
          </View>
          <Text style={s2.small}>{t(lang, 'ofService')}</Text>
          <Text style={[s2.small, { marginTop: 4, color: tone }]}>
            {digits(h.daysLeft)} {t(lang, 'daysLeft')}
          </Text>
          {span.months > 0 ? (
            <Text style={s2.spanText}>
              {digits(span.months)} {t(lang, span.months === 1 ? 'monthUnit' : 'monthsUnit')} {t(lang, 'andWord')} {digits(span.days)}{' '}
              {t(lang, 'daysUnit')}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={s2.svcWrap}>
        <View style={s2.barHead}>
          <SectionTitle>{t(lang, 'svcProgressLbl')}</SectionTitle>
          <Text style={s2.barPct}>{digits(Math.round(h.progress * 100))}%</Text>
        </View>
        <Bar value={h.progress} color={colors.leave} height={8} />
        <View style={s2.svcMeta}>
          <Text style={s2.tiny}>
            {t(lang, 'svcPassed')} {digits(totalDays - h.daysLeft)} {t(lang, 'daysUnit')}
          </Text>
          <Text style={s2.tiny}>
            {t(lang, 'svcLeft')} {digits(h.daysLeft)} {t(lang, 'daysUnit')}
          </Text>
        </View>
      </View>

      <PeriodPager />

      {finished.length ? (
        <Card>
        <View style={s2.pastHead}>
          <Pressable
            onPress={() => setPastOpen((v) => !v)}
            style={s2.pastBtn}
            accessibilityRole="button"
            accessibilityState={{ expanded: pastOpen }}
          >
            <Icon name="undo" color={colors.leave} size={14} />
            <Text style={[s2.pastText, a]}>{t(lang, 'editPastLbl')}</Text>
            <Text style={s2.pastHint}>{t(lang, 'pickPeriodLbl')}</Text>
            <Icon name={pastOpen ? 'chevRight' : 'chevDown'} color={colors.muted} size={14} />
          </Pressable>
        </View>
        {finished.length && pastOpen ? (
          <View style={s2.pastBody}>
            <Text style={[s2.small, a, { marginTop: 6 }]}>{t(lang, 'editPastHint')}</Text>
            <View style={s2.pickWrap}>
              {finished.slice().reverse().map((f) => {
                const ftone = f.period.kind === 'stay' ? colors.stay : colors.leave;
                const on = f.index === selIndex;
                return (
                  <Pressable
                    key={`${f.period.kind}-${f.period.start}`}
                    onPress={() => setPick(f.index)}
                    style={[s2.pick, on ? { borderColor: ftone, backgroundColor: ftone + '1F' } : null]}
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[s2.pickKind, on ? { color: ftone } : null]}>{t(lang, f.period.kind)}</Text>
                    <Text style={s2.pickDate}>{formatDate(f.period.start, lang, false)}</Text>
                  </Pressable>
                );
              })}
            </View>
            {sel ? (
              <>
                <View style={s2.selRow}>
                <View style={[s2.selDot, { backgroundColor: selTone }]} />
                <Pressable
                  onPress={() =>
                    pickDate(sel.period.start, (v) => {
                      if (v === sel.period.start) return;
                      const shift = diffDays(sel.period.start, v);
                      if (!setPeriodDates(sel.index, v, sel.period.end!)) return setPastMsg(t(lang, 'editNoRange'));
                      setPastMsg(pastShift(sel.index, shift));
                    })
                  }
                  accessibilityLabel={t(lang, 'edit')}
                >
                  <Value size={15}>{formatDate(sel.period.start, lang, false)}</Value>
                </Pressable>
                <Icon name={arrow} color={colors.muted} size={13} />
                <Pressable
                  onPress={() =>
                    pickDate(sel.period.end!, (v) => {
                      if (v === sel.period.end) return;
                      const shift = diffDays(sel.period.end!, v);
                      if (!setPeriodDates(sel.index, sel.period.start, v)) return setPastMsg(t(lang, 'editNoRange'));
                      setPastMsg(pastShift(sel.index, shift));
                    })
                  }
                  accessibilityLabel={t(lang, 'edit')}
                >
                  <Value size={15}>{formatDate(sel.period.end!, lang)}</Value>
                </Pressable>
                <Text style={s2.selLen}>
                  {digits(selLen)} {t(lang, 'daysUnit')}
                </Text>
              </View>
                <View style={s2.kindRow}>
                  <Text style={[s2.small, a]}>{t(lang, 'kindLbl')}</Text>
                  <View style={s2.kindChips}>
                    {(['stay', 'leave'] as const).map((k) => {
                      const on = sel.period.kind === k;
                      const ktone = k === 'stay' ? colors.stay : colors.leave;
                      return (
                        <Pressable
                          key={k}
                          onPress={() => {
                            const note = switchKind(sel.index, k);
                            if (note) setPastMsg(kindNoteLine(note, lang, digits));
                          }}
                          style={[s2.kindChip, on ? { backgroundColor: ktone + '2A', borderColor: ktone } : null]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                        >
                          <Text style={[s2.kindText, on ? { color: ktone } : null]}>{t(lang, k)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={s2.adjustHead}>
                  <Text style={[s2.small, a]}>{t(lang, 'addDaysLbl')}</Text>
                  {selNet !== 0 ? (
                    <View style={s2.adjustMeta}>
                      <View style={[s2.netBadge, { backgroundColor: selTone + '22' }]}>
                        <Text style={[s2.netText, { color: selTone }]}>
                          {t(lang, 'adjustedNet')} {selNet > 0 ? `+${digits(selNet)}` : `\u2212${digits(-selNet)}`} {t(lang, 'daysUnit')}
                        </Text>
                      </View>
                      <Pressable onPress={() => resetPeriod(sel.index)} style={s2.resetBtn} accessibilityLabel={t(lang, 'resetDefault')}>
                        <Icon name="undo" color={colors.muted} size={14} strokeWidth={2.1} />
                        <Text style={s2.resetText}>{t(lang, 'resetDefault')}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
                <View style={s2.chips}>
                  {[-7, -1, 1, 7].map((d) => (
                    <Chip
                      key={d}
                      flex={1}
                      label={`${d > 0 ? '+' : '\u2212'}${digits(Math.abs(d))}`}
                      onPress={() => {
                        adjust(sel.index, d);
                        setPastMsg(pastShift(sel.index, d));
                      }}
                    />
                  ))}
                </View>
                {pastMsg ? <Text style={[s2.note, a]}>{pastMsg}</Text> : null}
                <Text style={[s2.tiny, a, { marginTop: 8 }]}>{t(lang, 'shiftNote')}</Text>
              </>
            ) : null}
          </View>
        ) : null}
        </Card>
      ) : null}

      <Card accent={colors.ramadan}>
        <View style={s2.stateTop}>
          <Text style={[s2.badge, { color: colors.ramadan, backgroundColor: colors.ramadan + '22' }]}>{t(lang, 'ramadanRange')}</Text>
          <Text style={s2.small}>
            {formatDate(ram.range.start, lang, false)} {t(lang, 'toLbl')} {formatDate(ram.range.end, lang)}
          </Text>
        </View>
        {ram.state === 'in' ? (
          <>
            <Text style={[s2.title, a]}>
              {t(lang, 'ramadanDayNo')} {digits(ram.dayNo)} {t(lang, 'ofN')} {digits(ram.length)}
            </Text>
            <Text style={[s2.small, a, { marginTop: 6 }]}>
              {t(lang, 'ramadanEndsIn')} {digits(ram.days)} {t(lang, 'daysUnit')}
            </Text>
          </>
        ) : (
          <>
            <Text style={[s2.title, a]}>
              {t(lang, 'ramadanStartsIn')} {digits(ram.days)} {t(lang, 'daysUnit')}
            </Text>
            <Text style={[s2.small, a, { marginTop: 6 }]}>{formatDateFull(ram.range.start, lang)}</Text>
          </>
        )}
      </Card>

      {leaves.length ? (
        <Card>
          <SectionTitle>{t(lang, 'upcomingLbl')}</SectionTitle>
          {leaves.map(({ p, i }, k) => (
            <View key={p.start} style={s2.upRow}>
              <View style={[s2.upDot, { backgroundColor: colors.leave }]} />
              <Text style={s2.upName}>{p.name ?? `${t(lang, 'leave')} ${digits(k + 1)}`}</Text>
              <View style={s2.upDatesWrap}>
                <Text style={s2.upDates}>{formatDate(p.start, lang, false)}</Text>
                <Icon name={arrow} color={colors.muted} size={12} />
                <Text style={s2.upDates}>{formatDate(p.end!, lang)}</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <View style={s2.two}>
        <Card style={{ flex: 1 }}>
          <SectionTitle>{t(lang, 'leavesLeft')}</SectionTitle>
          <Text style={[s2.num, a]}>{digits(plan.leavesRemaining)}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <SectionTitle>{t(lang, 'endsOn')}</SectionTitle>
          <Text style={[s2.num, a, { fontSize: font.heading }]}>{formatDate(s.endDate, lang)}</Text>
        </Card>
      </View>

      <Card>
        <Text style={[s2.quote, a]}>{q.kind === 'verse' ? `\uFD3F${q.text}\uFD3E` : q.text}</Text>
        {q.kind === 'verse' ? (
          <Text style={[s2.small, a, { marginTop: 8 }]}>
            {t(lang, 'surah')} {surah} {digits(q.ref)}
          </Text>
        ) : null}
      </Card>
    </ScrollView>
    <UpdateScreen visible={showUpdates} onClose={() => setShowUpdates(false)} />
    </>
  );
}

const commonGap = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 };

const makeStyles = () =>
  StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.leave + '16',
    borderColor: colors.leave + '44',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  upd: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  updPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: radius.lg, backgroundColor: colors.leave + '14', borderColor: colors.leave + '66', borderWidth: 1, shadowColor: colors.leave, shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  updPct: { color: colors.leave, fontWeight: '700', fontSize: font.label },
  app: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  brandSub: { color: colors.muted, fontSize: font.tiny, marginTop: 1 },
  ringBox: { alignItems: 'center', justifyContent: 'center', marginTop: 6, marginBottom: 10 },
  ringText: { position: 'absolute', alignItems: 'center' },
  big: { color: colors.text, fontSize: font.display, fontWeight: '800' },
  pctSign: { color: colors.leave, fontSize: font.title, fontWeight: '800', marginBottom: 8, marginStart: 2 },
  spanText: { color: colors.muted, fontSize: font.small, marginTop: 4 },
  svcWrap: { marginTop: 2, marginBottom: 14 },
  barHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  barPct: { color: colors.textDim, fontSize: font.small, fontWeight: '700' },
  svcMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  periodBar: { marginBottom: 2 },
  small: { color: colors.muted, fontSize: font.label },
  warn: { color: colors.danger, fontSize: font.small, marginTop: -4, marginBottom: 4 },
  note: { color: colors.textDim, fontSize: font.small, marginTop: 8, marginBottom: 2 },
  pastHead: { marginBottom: 10 },
  pastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1,
  },
  pastText: { color: colors.text, fontSize: font.label, fontWeight: '700' },
  pastHint: { color: colors.muted, fontSize: font.tiny, flex: 1 },
  pastBody: { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 10, marginBottom: 6 },
  kindRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 12, paddingBottom: 10, borderBottomColor: colors.border, borderBottomWidth: 1 },
  kindChips: { flexDirection: 'row', gap: 6 },
  kindChip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  kindText: { color: colors.textDim, fontSize: font.small, fontWeight: '700' },
  askBox: { marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger + '66' },
  askText: { color: colors.text, fontSize: font.small, lineHeight: 20 },
  askBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },

  tiny: { color: colors.muted, fontSize: font.tiny },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stateTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.sm, fontSize: font.label, overflow: 'hidden', fontWeight: '700' },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  two: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  num: { color: colors.text, fontSize: font.number, fontWeight: '800', marginTop: 6 },
  dates: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  dateBox: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 10, borderColor: colors.border, borderWidth: 1 },
  dateHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dot: { position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: radius.xs, backgroundColor: colors.stay },
  dateVal: { color: colors.text, fontSize: font.value, fontWeight: '700', marginTop: 3 },
  chips: { flexDirection: 'row', gap: 6 },
  adjustHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, marginTop: 10 },
  adjustMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  netBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  netText: { fontSize: font.tiny, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  resetText: { color: colors.muted, fontSize: font.small },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pick: { width: '48%', borderColor: colors.borderHi, borderWidth: 1, borderRadius: radius.md, backgroundColor: colors.bg, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
  pickKind: { color: colors.textDim, fontSize: font.label, fontWeight: '700' },
  pickDate: { color: colors.muted, fontSize: font.tiny, marginTop: 2 },
  selRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  selDot: { width: 7, height: 7, borderRadius: radius.xs },
  selLen: { color: colors.muted, fontSize: font.small, marginStart: 'auto' },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, marginTop: 2 },
  upDot: { width: 8, height: 8, borderRadius: radius.xs },
  upName: { color: colors.text, fontSize: font.label, fontWeight: '700' },
  upDatesWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  upDates: { color: colors.muted, fontSize: font.small },
  quote: { color: colors.text, fontSize: font.heading, lineHeight: 30 },
});
