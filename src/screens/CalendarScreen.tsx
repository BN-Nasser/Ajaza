import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, radius } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { Card, Chip, Label, useAlign, useNum, EmptyState, useStyles } from '../ui/common.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { t, type StringKey } from '../i18n/strings.ts';
import { todayISO, formatDate } from '../format.ts';
import { monthGrid, dayState } from '../calendar/grid.ts';
import { eventsOn, isFriday } from '../calendar/holidays.ts';
import { isRamadanDay } from '../calendar/ramadan.ts';
import { toHijri, HIJRI_MONTHS_AR, HIJRI_MONTHS_EN } from '../calendar/hijri.ts';
import { GREG_MONTHS, WEEKDAYS, holidayName } from '../calendar/names.ts';
import { nextEntryDefaults } from '../engine/history.ts';
import { DateField } from '../ui/DateField.tsx';

const marks = {
  ramadan: { icon: 'crescent', color: '#6635AA', label: 'ramadanRange' },
  normal: { icon: 'leaveBag', color: '#096B5D', label: 'normalLeave' },
  sick: { icon: 'medicalCross', color: '#A12C51', label: 'sickLeave' },
  casual: { icon: 'bolt', color: '#8A4812', label: 'casualLeave' },
  pass: { icon: 'ticket', color: '#1E53A2', label: 'passBadge' },
} as const satisfies Record<string, { icon: IconName; color: string; label: StringKey }>;
type Mark = keyof typeof marks;
const legendMarks: Mark[] = ['normal', 'sick', 'casual', 'pass', 'ramadan'];

export function CalendarScreen() {
  const s = useStyles(makeStyles);
  const { lang, plan, data, addPast, removePass } = useApp();
  const a = useAlign();
  const n = useNum();
  const arDigits = (v: number | string, _ar?: boolean) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));
  const [sel, setSel] = useState(today);
  const [picker, setPicker] = useState(false);
  const [passSheet, setPassSheet] = useState(false);
  const weeks = useMemo(() => monthGrid(ym.y, ym.m), [ym]);

  const move = (d: number) =>
    setYm(({ y, m }) => {
      const total = y * 12 + (m - 1) + d;
      return { y: Math.floor(total / 12), m: (total % 12) + 1 };
    });

  const goToday = () => {
    setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) });
    setSel(today);
  };

  const first = weeks[0].find(Boolean)!;
  const last = weeks[weeks.length - 1].filter(Boolean).pop()!;
  const h1 = toHijri(first);
  const h2 = toHijri(last);
  const hm = ar ? HIJRI_MONTHS_AR : HIJRI_MONTHS_EN;
  const hijriSpan = h1.month === h2.month ? `${hm[h1.month - 1]} ${arDigits(h1.year)}` : `${hm[h1.month - 1]} - ${hm[h2.month - 1]} ${arDigits(h2.year)}`;

  const st = plan ? dayState(plan.periods, plan.projectedFrom, sel) : null;
  const ev = eventsOn(sel);
  const hs = toHijri(sel);
  const ram = isRamadanDay(sel);
  const dayPasses = data.passes.filter((p) => sel >= p.start && sel <= p.end);
  const passIndex = data.passes.findIndex((p) => sel >= p.start && sel <= p.end);
  const nextEntry = data.settings ? nextEntryDefaults(data.settings, data.log) : null;
  const canLogHere = nextEntry !== null && nextEntry.start === sel;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      {data.log.length === 0 ? (
        <EmptyState icon="calendar" title={t(lang, 'emptyCalTitle')} body={t(lang, 'emptyCalBody')} />
      ) : null}
      <View style={s.head}>
        <Pressable onPress={() => move(-1)} style={s.arrow} hitSlop={8}>
          <Icon name={ar ? 'chevRight' : 'chevLeft'} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setPicker(true)} style={{ alignItems: 'center' }} hitSlop={6}>
          <Text style={s.month}>
            {GREG_MONTHS[lang][ym.m - 1]} {arDigits(ym.y)}
          </Text>
          <Text style={s.hijri}>{hijriSpan}</Text>
        </Pressable>
        <Pressable onPress={() => move(1)} style={s.arrow} hitSlop={8}>
          <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.text} />
        </Pressable>
      </View>

      <View style={s.quick}>
        <Chip label={t(lang, 'todayBtn')} onPress={goToday} />
        <Chip label={t(lang, 'jumpMonth')} onPress={() => setPicker(true)} />
      </View>

      <View style={s.row}>
        {WEEKDAYS[lang].map((w, i) => (
          <Text key={i} style={[s.wd, i === 6 ? { color: colors.stay } : null]}>{w}</Text>
        ))}
      </View>
      {weeks.map((w, wi) => (
        <View key={wi} style={s.row}>
          {w.map((d, di) => {
            if (!d) return <View key={di} style={s.cell} />;
            const ds = plan ? dayState(plan.periods, plan.projectedFrom, d) : null;
            const tone = ds ? (ds.kind === 'stay' ? colors.stay : colors.leave) : null;
            const evs = eventsOn(d);
            const hd = toHijri(d);
            const isSel = d === sel;
            const ramadan = isRamadanDay(d);
            const leave = ds?.kind === 'leave' ? ds.leaveType ?? 'normal' : null;
            const pass = data.passes.some((p) => d >= p.start && d <= p.end);
            return (
              <Pressable
                key={d}
                style={s.cell}
                onPress={() => setSel(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSel }}
                accessibilityLabel={[formatDate(d, lang), ds && t(lang, ds.kind), leave && t(lang, marks[leave].label), pass && t(lang, marks.pass.label), ramadan && `${t(lang, 'ramadanRange')} ${arDigits(hd.day)}`].filter(Boolean).join(', ')}
              >
                <View
                  style={[
                    s.inner,
                    tone
                      ? {
                          backgroundColor: tone + (ds!.projected ? '1F' : '40'),
                          borderColor: tone + (ds!.projected ? '55' : 'AA'),
                          borderStyle: ds!.kind === 'leave' ? 'dashed' : 'solid',
                        }
                      : null,
                    d === today ? { borderColor: colors.text, borderWidth: 2 } : null,
                    isSel ? { borderColor: colors.text } : null,
                  ]}
                >
                  <Text style={[s.num, isFriday(d) ? { color: colors.stay } : null]}>{arDigits(Number(d.slice(8)))}</Text>
                  <Text style={s.hnum}>{arDigits(hd.day)}</Text>
                  {evs.some((e) => e.holiday) ? <View style={s.dot} /> : null}
                  {pass ? <View pointerEvents="none" style={s.passCorner}><CalendarMark mark="pass" /></View> : null}
                  {leave ? <View pointerEvents="none" style={s.leaveCorner}><CalendarMark mark={leave} /></View> : null}
                  {ramadan ? <View pointerEvents="none" style={s.moonCorner}><CalendarMark mark="ramadan" /></View> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={s.legend}>
        <Legend color={colors.stay} text={t(lang, 'stay')} />
        <Legend color={colors.leave} text={t(lang, 'leave')} dashed />
        {legendMarks.map((mark) => (
          <View key={mark} style={s.legendItem}>
            <CalendarMark mark={mark} />
            <Text style={s.legendText}>{t(lang, marks[mark].label)}</Text>
          </View>
        ))}
      </View>

      <Card accent={st ? (st.kind === 'stay' ? colors.stay : colors.leave) : colors.border} style={{ marginTop: 16 }}>
        <Text style={[s.selDate, a]}>{formatDate(sel, lang)}</Text>
        <Text style={[s.selHijri, a]}>
          {arDigits(hs.day)} {hm[hs.month - 1]} {arDigits(hs.year)} ({t(lang, 'approx')})
        </Text>
        {st ? (
          <Text style={[s.kind, a, { color: st.kind === 'stay' ? colors.stay : colors.leave }]}>
            {t(lang, st.kind)} · {t(lang, 'dayOf')} {arDigits(st.dayNo)} · {t(lang, st.projected ? 'expected' : 'actual')}
          </Text>
        ) : null}
        {ram ? (
          <Text style={[s.ev, a, { color: colors.ramadan }]}>
            {t(lang, 'ramadanRange')} · {t(lang, 'ramadanDayNo')} {arDigits(hs.day)}
          </Text>
        ) : null}
        {dayPasses.map((p) => (
          <View key={p.start} style={s.passRow}>
            <Text style={[s.ev, a, { color: colors.pass, flex: 1 }]}>
              {p.label ?? t(lang, 'passTitle')} · {formatDate(p.start, lang, false)} {t(lang, 'toLbl')} {formatDate(p.end, lang)}
            </Text>
            <Pressable onPress={() => removePass(passIndex)} hitSlop={8}>
              <Text style={s.passDel}>{t(lang, 'deleteLbl')}</Text>
            </Pressable>
          </View>
        ))}
        {ev.length === 0 ? (
          <Label>{t(lang, 'noEvents')}</Label>
        ) : (
          ev.map((e) => (
            <Text key={e.id} style={[s.ev, a]}>
              {holidayName(e.id, lang)} · {t(lang, e.basis === 'rule' ? 'fixedDate' : 'approx')}
            </Text>
          ))
        )}
        <View style={[s.quick, { marginTop: 10 }]}>
          <Chip tone={colors.pass} label={t(lang, 'addPass')} onPress={() => setPassSheet(true)} />
        </View>
        {canLogHere && nextEntry ? (
          <View style={{ marginTop: 10 }}>
            <Chip
              tone={nextEntry.kind === 'stay' ? colors.stay : colors.leave}
              label={`${t(lang, 'addFromHere')} · ${t(lang, nextEntry.kind)}`}
              onPress={() => addPast({ kind: nextEntry.kind, start: sel })}
            />
          </View>
        ) : null}
      </Card>
      <Text style={[s.note, a]}>{t(lang, 'hijriNote')}</Text>

      {passSheet ? <PassSheet day={sel} onClose={() => setPassSheet(false)} /> : null}

      <Modal transparent visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicker(false)} />
        <View style={s.sheet}>
          <View style={s.yearRow}>
            <Pressable onPress={() => setYm({ ...ym, y: ym.y - 1 })} style={s.arrow} hitSlop={8}>
              <Icon name={ar ? 'chevRight' : 'chevLeft'} color={colors.text} size={18} />
            </Pressable>
            <Text style={s.month}>{arDigits(ym.y)}</Text>
            <Pressable onPress={() => setYm({ ...ym, y: ym.y + 1 })} style={s.arrow} hitSlop={8}>
              <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.text} size={18} />
            </Pressable>
          </View>
          <View style={s.monthGrid}>
            {GREG_MONTHS[lang].map((m, i) => (
              <Pressable
                key={m}
                onPress={() => {
                  setYm({ ...ym, m: i + 1 });
                  setPicker(false);
                }}
                style={[s.monthCell, ym.m === i + 1 ? { borderColor: colors.leave, backgroundColor: colors.leave + '22' } : null]}
              >
                <Text style={[s.monthCellText, ym.m === i + 1 ? { color: colors.leave } : null]}>{m}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function PassSheet({ day, onClose }: { day: string; onClose(): void }) {
  const s = useStyles(makeStyles);
  const { lang, addPass } = useApp();
  const a = useAlign();
  const [start, setStart] = useState(day);
  const [end, setEnd] = useState(day);
  const [label, setLabel] = useState('');
  const bad = end < start;
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <Text style={[s.month, a, { marginBottom: 10 }]}>{t(lang, 'passTitle')}</Text>
        <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
        <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} />
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder={t(lang, 'passReasonPh')}
          placeholderTextColor={colors.muted}
          style={[s.input, a]}
        />
        {bad ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{t(lang, 'badEntry')}</Text> : null}
        <Text style={[s.note, a, { marginTop: 0, marginBottom: 10 }]}>{t(lang, 'passNote')}</Text>
        <Chip
          tone={colors.pass}
          label={t(lang, 'save')}
          onPress={() => {
            if (bad) return;
            addPass({ start, end, label: label.trim() || undefined });
            onClose();
          }}
        />
      </View>
    </Modal>
  );
}

function CalendarMark({ mark }: { mark: Mark }) {
  const s = useStyles(makeStyles);
  const { icon, color } = marks[mark];
  return <View style={[s.badge, { backgroundColor: color }]}><Icon name={icon} color="#FFFFFF" size={11} /></View>;
}

function Legend({ color, text, dashed }: { color: string; text: string; dashed?: boolean }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.legendItem}>
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: radius.xs,
          backgroundColor: color + '99',
          borderColor: color,
          borderWidth: 1,
          borderStyle: dashed ? 'dashed' : 'solid',
        }}
      />
      <Text style={s.legendText}>{text}</Text>
    </View>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  arrow: { width: 40, height: 40, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  month: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  hijri: { color: colors.muted, fontSize: font.label, marginTop: 2 },
  quick: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  row: { flexDirection: 'row' },
  wd: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: font.small, paddingVertical: 6 },
  cell: { flex: 1, aspectRatio: 0.9, padding: 2 },
  inner: { flex: 1, borderRadius: radius.sm, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  num: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  hnum: { color: colors.muted, fontSize: font.tiny, marginTop: 1 },
  dot: { position: 'absolute', top: 4, end: 5, width: 6, height: 6, borderRadius: radius.xs, backgroundColor: '#F472B6' },
  moonCorner: { position: 'absolute', top: 2, start: 2 },
  leaveCorner: { position: 'absolute', bottom: 2, start: 2 },
  passCorner: { position: 'absolute', bottom: 2, end: 2 },
  badge: { width: 13, height: 13, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendText: { color: colors.muted, fontSize: font.small },
  legend: { flexDirection: 'row', gap: 12, marginTop: 12, justifyContent: 'center', flexWrap: 'wrap' },
  selDate: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  selHijri: { color: colors.muted, fontSize: font.label, marginTop: 2, marginBottom: 8 },
  kind: { fontSize: font.body, fontWeight: '600', marginBottom: 6 },
  ev: { color: colors.text, fontSize: font.body, marginTop: 4 },
  note: { color: colors.muted, fontSize: font.small, marginTop: 12, lineHeight: 18 },
  backdrop: { flex: 1, backgroundColor: '#000000AA' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30, borderColor: colors.border, borderWidth: 1 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthCell: { width: '30%', paddingVertical: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, alignItems: 'center' },
  monthCellText: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  passRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  passDel: { color: colors.danger, fontSize: font.small },
  input: { color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderHi, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 },
});
