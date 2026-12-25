import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Entry, Mark, Note, Page, Rule, SectionMark, tabular } from '../ui/system.tsx';
import { Icon } from '../ui/Icon.tsx';
import { t } from '../i18n/strings.ts';
import { todayISO, formatDate, formatDateFull } from '../format.ts';
import { monthGrid, dayState } from '../calendar/grid.ts';
import { eventsOn, isFriday } from '../calendar/holidays.ts';
import { isRamadanDay } from '../calendar/ramadan.ts';
import { toHijri, HIJRI_MONTHS_AR, HIJRI_MONTHS_EN } from '../calendar/hijri.ts';
import { GREG_MONTHS, WEEKDAYS, holidayName } from '../calendar/names.ts';
import { nextEntryDefaults } from '../engine/history.ts';
import { DateField } from '../ui/DateField.tsx';
import { editNoteLine } from '../i18n/editNote.ts';

export function CalendarScreen() {
  const s = useStyles(makeStyles);
  const { lang, plan, data, current, setCurrentStart, addPast, removePass } = useApp();
  const a = useAlign();
  const n = useNum();
  const digits = (v: number | string) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));
  const [sel, setSel] = useState(today);
  const [picker, setPicker] = useState(false);
  const [startNote, setStartNote] = useState<string | null>(null);
  const [startAsk, setStartAsk] = useState<{ kind: string; start: string; end?: string } | null>(null);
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
  const hijriSpan = h1.month === h2.month ? `${hm[h1.month - 1]} ${digits(h1.year)}` : `${hm[h1.month - 1]} - ${hm[h2.month - 1]} ${digits(h2.year)}`;

  const st = plan ? dayState(plan.periods, plan.projectedFrom, sel) : null;
  // The period the chosen day falls in, so the sheet names it the way he named it.
  const selPeriod = plan ? plan.periods.find((p) => sel >= p.start && sel <= (p.end ?? sel)) ?? null : null;
  const selName = selPeriod?.name ?? null;
  const ev = eventsOn(sel);
  const hs = toHijri(sel);
  const ram = isRamadanDay(sel);
  const dayPasses = data.passes.filter((p) => sel >= p.start && sel <= p.end);
  const passIndex = data.passes.findIndex((p) => sel >= p.start && sel <= p.end);
  const nextEntry = data.settings ? nextEntryDefaults(data.settings, data.log) : null;

  const applyStart = (opts?: { confirmDelete?: boolean }) => {
    const r = setCurrentStart(sel, opts);
    if (r.ok) {
      setStartAsk(null);
      setStartNote(editNoteLine(r.note, lang, digits, (d) => formatDateFull(d, lang, false)));
      return;
    }
    if (r.reason === 'confirm') setStartAsk(r.deletes.period);
    else {
      setStartAsk(null);
      setStartNote(t(lang, 'editNoRange'));
    }
  };
  const makeStart = () => applyStart();
  const canLogHere = nextEntry !== null && nextEntry.start === sel;

  return (
    <Page>
      {/* The month is the page title, with its Hijri span under it. */}
      <View style={s.head}>
        <Pressable onPress={() => move(-1)} style={s.arrow} hitSlop={8} accessibilityLabel={t(lang, 'prevMonthLbl')}>
          <Icon name={ar ? 'chevRight' : 'chevLeft'} color={colors.textDim} size={18} />
        </Pressable>
        <Pressable onPress={() => setPicker(true)} style={{ alignItems: 'center' }} hitSlop={6}>
          <Text style={[s.month, tabular]}>
            {GREG_MONTHS[lang][ym.m - 1]} {digits(ym.y)}
          </Text>
          <Text style={s.hijri}>{hijriSpan}</Text>
        </Pressable>
        <Pressable onPress={() => move(1)} style={s.arrow} hitSlop={8} accessibilityLabel={t(lang, 'nextMonthLbl')}>
          <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.textDim} size={18} />
        </Pressable>
      </View>

      <View style={s.wdRow}>
        {WEEKDAYS[lang].map((w, i) => (
          <Text key={i} style={[s.wd, i === 6 ? { color: colors.stay } : null]}>{w}</Text>
        ))}
      </View>
      <Rule />

      {weeks.map((w, wi) => (
        <View key={wi} style={s.row}>
          {w.map((d, di) => {
            if (!d) return <View key={di} style={s.cell} />;
            const ds = plan ? dayState(plan.periods, plan.projectedFrom, d) : null;
            const tone = ds ? (ds.kind === 'stay' ? colors.stay : colors.leave) : null;
            const isSel = d === sel;
            const isToday = d === today;
            const ramadan = isRamadanDay(d);
            const pass = data.passes.some((p) => d >= p.start && d <= p.end);
            const holiday = eventsOn(d).some((e) => e.holiday);
            const hd = toHijri(d);
            return (
              <Pressable
                key={d}
                style={s.cell}
                onPress={() => {
                  setSel(d);
                  setStartNote(null);
                  setStartAsk(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSel }}
                testID={'cal-' + d}
                accessibilityLabel={[formatDate(d, lang), ds && t(lang, ds.kind), pass && t(lang, 'passTitle'), ramadan && t(lang, 'ramadanRange')]
                  .filter(Boolean)
                  .join(', ')}
              >
                <View style={[s.numBox, isSel ? { backgroundColor: colors.accent } : null]}>
                  <Text
                    style={[
                      s.num,
                      tabular,
                      isFriday(d) && !isSel ? { color: colors.stay } : null,
                      isSel ? { color: colors.onAccent, fontWeight: '800' } : null,
                    ]}
                  >
                    {digits(Number(d.slice(8)))}
                  </Text>
                </View>
                <View style={[s.bar, tone ? { backgroundColor: ds!.projected ? tone + '55' : tone } : null]} />
                <Text style={[s.hnum, tabular]}>{digits(hd.day)}</Text>
                <View style={s.dots}>
                  {pass ? <View style={[s.dot, { backgroundColor: colors.pass }]} /> : null}
                  {ramadan ? <View style={[s.dot, { backgroundColor: colors.ramadan }]} /> : null}
                  {holiday && !ramadan ? <View style={[s.dot, { backgroundColor: colors.textDim }]} /> : null}
                </View>
                {isToday && !isSel ? <View style={s.todayRule} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      {/* The key, one line, quiet. */}
      <View style={s.legend}>
        <View style={s.legendItem}>
          <Mark tone={colors.stay} size={6} />
          <Text style={s.legendText}>{t(lang, 'stay')}</Text>
        </View>
        <View style={s.legendItem}>
          <Mark tone={colors.leave} size={6} />
          <Text style={s.legendText}>{t(lang, 'leave')}</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: colors.pass }]} />
          <Text style={s.legendText}>{t(lang, 'passTitle')}</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: colors.ramadan }]} />
          <Text style={s.legendText}>{t(lang, 'ramadanRange')}</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: colors.textDim }]} />
          <Text style={s.legendText}>{t(lang, 'holidaysLbl')}</Text>
        </View>
      </View>

      {/* The day he tapped, as a page of its own. */}
      <SectionMark>{formatDate(sel, lang)}</SectionMark>
      <Entry label={t(lang, 'hijriLbl')} value={`${digits(hs.day)} ${hm[hs.month - 1]} ${digits(hs.year)}`} sub={t(lang, 'approx')} />
      {st ? (
        <Entry
          label={t(lang, 'kindLbl')}
          value={`${selName ?? t(lang, st.kind)} \u00b7 ${t(lang, 'dayOf')} ${digits(st.dayNo)}`}
          sub={st.projected ? t(lang, 'expected') : undefined}
          tone={st.kind === 'stay' ? colors.stay : colors.leave}
        />
      ) : null}
      {ram ? <Entry label={t(lang, 'ramadanRange')} value={`${t(lang, 'ramadanDayNo')} ${digits(hs.day)}`} tone={colors.ramadan} /> : null}
      {dayPasses.map((p) => (
        <Entry
          key={p.start}
          label={p.label ?? t(lang, 'passTitle')}
          sub={`${formatDate(p.start, lang, false)} ${t(lang, 'toLbl')} ${formatDate(p.end, lang)}`}
          value={t(lang, 'deleteLbl')}
          tone={colors.pass}
          onPress={() => removePass(passIndex)}
        />
      ))}
      {ev.length === 0 ? <Entry label={t(lang, 'noEvents')} /> : ev.map((e) => <Entry key={e.id} label={holidayName(e.id, lang)} value={t(lang, e.basis === 'rule' ? 'fixedDate' : 'approx')} />)}

      {current >= 0 ? (
        <>
          <Action label={t(lang, 'makeStartLbl')} onPress={makeStart} icon="chevRight" strong />
          {startAsk ? (
            <View style={s.askBox}>
              <Text style={[s.askText, a]}>
                {t(lang, 'noRoomBefore')} {t(lang, startAsk.kind === 'stay' ? 'stay' : 'leave')} {formatDate(startAsk.start, lang, false)}
                {startAsk.end ? ` \u2190 ${formatDate(startAsk.end, lang, false)}` : ''}
              </Text>
              <View style={s.askBtns}>
                <Pressable onPress={() => applyStart({ confirmDelete: true })}>
                  <Text style={[s.askBtn, { color: colors.danger }]}>{t(lang, 'removeIt')}</Text>
                </Pressable>
                <Pressable onPress={() => setStartAsk(null)}>
                  <Text style={s.askBtn}>{t(lang, 'cancel')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {startNote ? <Note>{startNote}</Note> : null}
        </>
      ) : null}
      {canLogHere && nextEntry ? (
        <Action label={`${t(lang, 'addFromHere')} \u00b7 ${t(lang, nextEntry.kind)}`} onPress={() => addPast({ kind: nextEntry.kind, start: sel })} icon="chevRight" />
      ) : null}
      <Action label={t(lang, 'addPass')} onPress={() => setPassSheet(true)} icon="chevRight" tone={colors.pass} />
      <Action label={t(lang, 'jumpMonth')} onPress={() => setPicker(true)} icon="chevRight" />
      <Action label={t(lang, 'todayBtn')} onPress={goToday} icon="chevRight" />
      <Note>{t(lang, 'hijriNote')}</Note>

      {passSheet ? <PassSheet day={sel} onClose={() => setPassSheet(false)} /> : null}

      <Modal transparent visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicker(false)} />
        <View style={s.sheet}>
          <View style={s.yearRow}>
            <Pressable onPress={() => setYm({ ...ym, y: ym.y - 1 })} style={s.arrow} hitSlop={8}>
              <Icon name={ar ? 'chevRight' : 'chevLeft'} color={colors.text} size={18} />
            </Pressable>
            <Text style={[s.month, tabular]}>{digits(ym.y)}</Text>
            <Pressable onPress={() => setYm({ ...ym, y: ym.y + 1 })} style={s.arrow} hitSlop={8}>
              <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.text} size={18} />
            </Pressable>
          </View>
          <View style={s.monthGrid}>
            {GREG_MONTHS[lang].map((m, i) => {
              const on = ym.m === i + 1;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    setYm({ ...ym, m: i + 1 });
                    setPicker(false);
                  }}
                  style={[s.monthCell, on ? { backgroundColor: colors.accent } : null]}
                >
                  <Text style={[s.monthCellText, on ? { color: colors.onAccent, fontWeight: '700' } : null]}>{m}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </Page>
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
        <Text style={[s.sheetTitle, a]}>{t(lang, 'passTitle')}</Text>
        <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
        <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} />
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder={t(lang, 'passReasonPh')}
          placeholderTextColor={colors.muted}
          style={[s.input, a]}
        />
        {bad ? <Note tone={colors.danger}>{t(lang, 'badEntry')}</Note> : null}
        <Note>{t(lang, 'passNote')}</Note>
        <Action
          label={t(lang, 'save')}
          tone={colors.pass}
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

const makeStyles = () =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.md },
    arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    month: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4 },
    hijri: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 1 },

    wdRow: { flexDirection: 'row', paddingBottom: space.sm },
    wd: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, fontWeight: '700' },

    row: { flexDirection: 'row' },
    cell: { flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 4 },
    numBox: { minWidth: 30, height: 30, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
    num: { color: colors.text, fontSize: font.value, lineHeight: leading.value, fontWeight: '600' },
    bar: { width: 20, height: 3, borderRadius: 1.5, backgroundColor: 'transparent', marginTop: 2 },
    hnum: { color: colors.muted, fontSize: 9, lineHeight: 12, marginTop: 1, opacity: 0.8 },
    dots: { flexDirection: 'row', gap: 2, height: 4, alignItems: 'center' },
    dot: { width: 4, height: 4, borderRadius: 2 },
    todayRule: { position: 'absolute', bottom: 0, start: 6, end: 6, height: 2, backgroundColor: colors.text, borderRadius: 1 },

    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendText: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },

    askBox: { marginTop: space.sm, paddingStart: space.md, borderStartWidth: 2, borderStartColor: colors.danger },
    askText: { color: colors.text, fontSize: font.small, lineHeight: leading.small },
    askBtns: { flexDirection: 'row', gap: space.xl, marginTop: space.sm },
    askBtn: { fontSize: font.body, lineHeight: leading.body, fontWeight: '700', color: colors.textDim },

    backdrop: { flex: 1, backgroundColor: '#000000AA' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: 30 },
    sheetTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.md },
    yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
    monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
    monthCell: { width: '30%', paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center', backgroundColor: colors.surfaceAlt },
    monthCellText: { color: colors.text, fontSize: font.body, fontWeight: '600' },
    input: { color: colors.text, fontSize: font.body, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, marginTop: space.md },
  });
