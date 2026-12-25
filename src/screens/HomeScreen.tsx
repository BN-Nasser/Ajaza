import { useRef, useState } from 'react';
import { Modal, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme/colors.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Ayah, Entry, Figure, Mark, Note, Page, SectionMark, Segmented, Signed, ltr, tabular } from '../ui/system.tsx';
import { ServiceShape } from '../ui/shapes.tsx';
import { t } from '../i18n/strings.ts';
import { formatDate, formatDateFull, refLabel, todayISO } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { homeSummary } from '../home.ts';
import { finishedPeriods, netAdjustment } from '../engine/history.ts';
import { editNoteLine, kindNoteLine } from '../i18n/editNote.ts';
import { quoteForDay } from '../quotes/pick.ts';
import { Icon } from '../ui/Icon.tsx';
import { usePickDate } from '../ui/DateSheet.tsx';
import { UpdateScreen } from './UpdateScreen.tsx';
import { PeriodPager } from './PeriodPager.tsx';
import { UpdateCard } from '../ui/UpdateCard.tsx';
import { shouldOfferUpdate } from '../update/offer.ts';
import { SURAH_AR, SURAH_EN } from '../quotes/surahs.ts';
import { ramadanAround } from '../calendar/ramadan.ts';
import { planSummary } from '../share/summary.ts';
import { CARD_H, CARD_W, PlanCard, cardData, sharePlanImage } from '../share/card.tsx';

const MINI_R = 8.5;
const MINI_C = 2 * Math.PI * MINI_R;

export function HomeScreen() {
  const s2 = useStyles(makeStyles);
  const {
    lang, plan, data, current, adjust, resetPeriod, appearance,
    setPeriodDates, setPeriodNoteAt, switchKind, updater: up, boundary, acceptBoundary, setTab, dismissUpdate,
  } = useApp();
  const [pick, setPick] = useState<number | null>(null);
  const [dateMsg, setDateMsg] = useState<string | null>(null);
  const [pastOpen, setPastOpen] = useState(true);
  const [noteDraft, setNoteDraft] = useState<{ index: number; text: string } | null>(null);
  const [showUpdates, setShowUpdates] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  /** The period under his finger on the strip, while he holds it. */
  const [peek, setPeek] = useState<number | null>(null);
  const [bandW, setBandW] = useState(0);
  const cardRef = useRef<any>(null);
  const pickDate = usePickDate();
  const a = useAlign();
  const n = useNum();
  const digits = (v: number | string) => n(v);
  const ar = lang === 'ar';
  const today = todayISO();
  const hasUpdate = up.state === 'available' || up.state === 'downloading' || up.state === 'verifying' || up.state === 'installing' || up.state === 'needPermission';

  if (!plan || !data.settings) {
    return (
      <Page>
        <Headless />
        <Text style={[s2.emptyTitle, a]}>{t(lang, 'emptyHomeTitle')}</Text>
        <Note>{t(lang, 'emptyHomeBody')}</Note>
        <Action label={t(lang, 'goSettings')} onPress={() => setTab('settings')} icon="chevRight" strong />
      </Page>
    );
  }

  const s = data.settings;
  const h = homeSummary(plan, s, today);
  const totalDays = diffDays(s.startDate, s.endDate) + 1;
  const q = quoteForDay(today, data.phrases);
  const st = h.state;
  const cur = current >= 0 ? plan.periods[current] : null;
  const pct = `${digits(Math.round(h.progress * 100))}${ar ? '\u066A' : '%'}`;
  const ram = ramadanAround(today);
  const leaves = plan.periods.map((p, i) => ({ p, i })).filter((x) => x.p.kind === 'leave' && x.p.end! >= today).slice(0, 3);
  const finished = finishedPeriods(plan, current);
  const selIndex = pick;
  const sel = finished.find((f) => f.index === selIndex) ?? null;
  const selTone = sel ? (sel.period.kind === 'stay' ? colors.stay : colors.leave) : colors.border;
  const selNet = sel ? netAdjustment(s, sel.period) : 0;
  const selLen = sel ? diffDays(sel.period.start, sel.period.end!) + 1 : 0;
  const arrowGlyph = ar ? '\u2190' : '\u2192';
  // The ring colours come from the palette: measured apart when the theme is in charge, and his
  // own picks when he has set them. See theme/rings.ts.
  const rings = { service: colors.ringService, stay: colors.stay, leave: colors.leave };

  // One line after reshaping a past period: what moved, and where the current period starts now.
  const pastShift = (index: number, days: number): string | null => {
    const parts: string[] = [];
    const count = Math.max(plan.periods.length - index - 1, 0);
    if (count > 0 && days !== 0) {
      const noun = ar ? t(lang, count >= 2 && count <= 10 ? 'periodsWord' : 'periodWord') : t(lang, count === 1 ? 'periodWord' : 'periodsWord');
      const later = t(lang, 'laterWord');
      const tail = `${t(lang, 'byWord')} ${digits(Math.abs(days))} ${t(lang, 'daysPlural')}`;
      parts.push(ar ? `${t(lang, 'movedWord')} ${digits(count)} ${noun} ${later} ${tail}` : `${t(lang, 'movedWord')} ${digits(count)} ${later} ${noun} ${tail}`);
    }
    if (cur && days !== 0) parts.push(`${t(lang, 'currentStartsNow')} ${formatDateFull(addDays(cur.start, days), lang, false)}`);
    return parts.length ? parts.join(' \u00b7 ') : null;
  };

  // What the one big number counts, and the line under it that says where he is today.
  let big = '';
  let unit = '';
  let sub: string | null = null;
  let stateLabel = '';
  let stateTone = colors.muted;
  if (st.phase === 'before') {
    big = digits(st.startsIn);
    unit = t(lang, 'daysToStart');
    sub = formatDateFull(s.startDate, lang, false);
    stateLabel = t(lang, 'serviceLbl');
  } else if (st.phase === 'after') {
    big = digits(totalDays);
    unit = t(lang, 'daysServed');
    sub = formatDateFull(s.endDate, lang, false);
    stateLabel = t(lang, 'finished');
  } else {
    stateLabel = t(lang, st.kind);
    stateTone = st.kind === 'stay' ? colors.stay : colors.leave;
    if (st.changeIn !== null && st.changeOn) {
      big = digits(st.changeIn);
      unit = st.kind === 'stay' ? t(lang, 'daysToNextLeave') : t(lang, 'daysToReturn');
      sub = `${formatDate(st.changeOn, lang, false)} \u00b7 ${t(lang, 'todayIs')} ${digits(st.dayNo)} ${t(lang, 'ofN')} ${digits(st.length)}`;
    } else {
      big = digits(h.daysLeft);
      unit = t(lang, 'serviceDaysLeft');
      sub = `${t(lang, 'todayIs')} ${digits(st.dayNo)} ${t(lang, 'ofN')} ${digits(st.length)}`;
    }
  }

  const surahNum = q.kind === 'verse' ? Number(q.ref.split(':')[0]) : 0;
  const surah = q.kind === 'verse' ? (ar ? SURAH_AR : SURAH_EN)[surahNum] : '';
  const share = () => {
    void Share.share({ message: planSummary(data, plan, today, lang) }).catch(() => {});
  };

  return (
    <>
      <Page>
        {/* The line he reads first: above everything, on its own ground, in full. */}
        <Ayah
          top
          text={q.text}
          ornament={q.kind === 'verse'}
          source={q.kind === 'verse' ? `${t(lang, 'surah')} ${surah} ${refLabel(digits(q.ref))}` : undefined}
        />

        {/* A new version says so here, once, without waiting to be asked for. */}
        {up.info && shouldOfferUpdate(up.state, up.info.versionCode, data.updateSeenV) ? (
          <UpdateCard
            info={up.info}
            state={up.state}
            progress={up.progress}
            lang={lang}
            onInstall={() => void up.install()}
            onDismiss={() => dismissUpdate(up.info!.versionCode)}
          />
        ) : null}

        {/* The state he is in, today's date, and the two things that leave the screen. */}
        <View style={s2.stateRow}>
          <View style={s2.stateLeft}>
            <Mark tone={stateTone} />
            <Text style={[s2.stateText, { color: stateTone === colors.muted ? colors.textDim : stateTone }]}>{stateLabel}</Text>
          </View>
          <Text style={[s2.today, tabular]}>{formatDateFull(today, lang, false)}</Text>
          <View style={s2.stateIcons}>
            <Pressable onPress={() => setShareOpen(true)} hitSlop={8} accessibilityLabel={t(lang, 'sharePlan')} style={s2.iconTap}>
              <Icon name="share" color={colors.muted} size={18} />
            </Pressable>
            {hasUpdate ? (
              <Pressable onPress={() => setShowUpdates(true)} hitSlop={8} accessibilityLabel={t(lang, 'updateAvail')} style={s2.iconTap}>
                {up.state === 'downloading' || up.state === 'verifying' ? (
                  <Svg width={18} height={18}>
                    <Circle cx={9} cy={9} r={MINI_R} stroke={colors.surfaceHi} strokeWidth={2} fill="none" />
                    <Circle
                      cx={9}
                      cy={9}
                      r={MINI_R}
                      stroke={colors.leave}
                      strokeWidth={2}
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={`${Math.max((up.state === 'verifying' ? 1 : up.progress) * MINI_C, 0.001)} ${MINI_C}`}
                      transform="rotate(-90 9 9)"
                    />
                  </Svg>
                ) : (
                  <Icon name="download" color={colors.leave} size={18} />
                )}
              </Pressable>
            ) : null}
          </View>
        </View>

        {boundary ? (
          <View style={s2.noticeWrap}>
            <Text style={[s2.noticeTitle, a]}>{t(lang, 'checkinTitle')}</Text>
            <Note>
              {t(lang, 'checkinBody')} {t(lang, boundary.kind)} · {t(lang, 'dayOf')} {digits(boundary.dayNo)} {t(lang, 'ofN')} {digits(boundary.length)}
            </Note>
            <View style={s2.noticeBtns}>
              <Pressable onPress={acceptBoundary} style={s2.noticeBtn}>
                <Text style={s2.noticeBtnText}>{t(lang, 'checkinYes')}</Text>
              </Pressable>
              <Pressable onPress={() => setTab('log')} style={s2.noticeBtn}>
                <Text style={[s2.noticeBtnText, { color: colors.muted }]}>{t(lang, 'checkinFix')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* The one place that carries the day's meaning: what he is in, how much is left of it,
            and the date it turns. Set in ink on the page's own paper, full bleed, no card. */}
        {/* The hero is the page one step up, never a field of colour. What he is in is carried
            by three small marks instead: the dot beside the name, the rule under the figure, and
            the ring below. Same information, a fraction of the area. */}
        <View style={s2.hero}>
          <View style={s2.heroTop}>
            <Mark tone={stateTone} size={8} />
            <Text style={s2.heroState}>{cur?.name ?? stateLabel}</Text>
          </View>
          <View style={s2.heroNumRow}>
            <Text style={[s2.heroNum, tabular]}>{big}</Text>
            <Text style={s2.heroUnit}>{unit}</Text>
          </View>
          <View style={[s2.heroRule, { backgroundColor: stateTone }]} />
          {appearance.shape === 'halo' && st.phase === 'in' ? (
            <Text style={[s2.heroPeriod, { color: stateTone }]}>
              {`${t(lang, st.kind)} \u2068${digits(Math.round(st.periodProgress * 100))}${ar ? '٪' : '%'}\u2069`}
            </Text>
          ) : null}
          {sub ? <Text style={[s2.heroSub, tabular]}>{sub}</Text> : null}
        </View>

        {/* The service itself, as one band: every period a piece, today a tick. */}
        <View style={s2.bandWrap}>
          {/* A long press on the strip names the period under the finger. Tapping still does
              nothing new; nothing else on the strip owns a gesture. */}
          <View
            onLayout={(e) => setBandW(e.nativeEvent.layout.width)}
          >
            <Pressable
              delayLongPress={280}
              onLongPress={(e) => {
                if (!bandW) return;
                const x = e.nativeEvent.locationX;
                // The strip runs right to left, so the first period is at the right edge.
                const fromStart = ar ? bandW - x : x;
                const at = Math.max(0, Math.min(fromStart / bandW, 0.9999));
                const total = plan.periods.reduce((n, p) => n + Math.max(diffDays(p.start, p.end ?? p.start) + 1, 1), 0);
                let acc = 0;
                let found = 0;
                for (let i = 0; i < plan.periods.length; i++) {
                  const len = Math.max(diffDays(plan.periods[i].start, plan.periods[i].end ?? plan.periods[i].start) + 1, 1);
                  acc += len;
                  if (at * total < acc) {
                    found = i;
                    break;
                  }
                }
                setPeek(found);
              }}
              onPress={() => setPeek(null)}
              accessibilityLabel={t(lang, 'svcProgressLbl')}
            >
              <ServiceShape
            shape={appearance.shape}
            periods={plan.periods.map((p) => ({ kind: p.kind, start: p.start, end: p.end }))}
            today={today}
            progress={h.progress}
            height={10}
            tone={stateTone}
            rings={rings}
                label={t(lang, 'svcProgressLbl')}
              />
            </Pressable>
          </View>
          {/* The key: a square in each colour with its reading beside it, under every shape, not
              only under the rings. All three are here all the time, so the two period colours can
              be compared even when only one of them is the period he is in - that one carries a
              percentage, the other carries none. */}
          <View style={s2.legend}>
              <View style={s2.legendItem}>
                <View style={[s2.legendSwatch, { backgroundColor: rings.service }]} />
                <Text style={s2.legendLbl}>{t(lang, 'serviceLbl')}</Text>
                <Text style={[s2.legendVal, tabular]}>{pct}</Text>
              </View>
              {(['stay', 'leave'] as const).map((k) => (
                <View key={k} style={s2.legendItem}>
                  <View style={[s2.legendSwatch, { backgroundColor: rings[k] }]} />
                  <Text style={s2.legendLbl}>{t(lang, k)}</Text>
                  {st.phase === 'in' && st.kind === k ? (
                    <Text style={[s2.legendVal, tabular]}>
                      {`\u2068${digits(Math.round(st.periodProgress * 100))}${ar ? '٪' : '%'}\u2069`}
                    </Text>
                  ) : null}
                </View>
              ))}
          </View>
          {peek !== null && plan.periods[peek] ? (
            <View style={s2.peek}>
              <Text style={s2.peekName}>{plan.periods[peek].name ?? `${t(lang, plan.periods[peek].kind)} ${digits(peek + 1)}`}</Text>
              <Text style={s2.peekMeta}>
                {`${t(lang, plan.periods[peek].kind)} · ${formatDate(plan.periods[peek].start, lang, false)} ${arrowGlyph} ${formatDate(plan.periods[peek].end ?? today, lang, false)} · ${digits(Math.max(diffDays(plan.periods[peek].start, plan.periods[peek].end ?? plan.periods[peek].start) + 1, 1))} ${t(lang, 'daysUnit')}`}
              </Text>
            </View>
          ) : null}
          {appearance.shape === 'band' || appearance.shape === 'tally' ? (
            <View style={s2.bandLabels}>
              <Text style={[s2.bandLbl, tabular]}>{formatDate(s.startDate, lang, false)}</Text>
              <Text style={[s2.bandLbl, tabular]}>{pct}</Text>
              <Text style={[s2.bandLbl, tabular]}>{formatDate(s.endDate, lang)}</Text>
            </View>
          ) : (
            /* Ring, arc and the bare figure have no ends to label. The start is the one fact the
               ruled rows below do not state, so it gets a ruled line of its own rather than a
               single date floating under the drawing. */
            <View style={[s2.bandLabels, s2.bandLabelsRuled]}>
              <Text style={[s2.bandLbl]}>{t(lang, 'fromLbl')}</Text>
              <Text style={[s2.bandLbl, tabular]}>{formatDate(s.startDate, lang)}</Text>
            </View>
          )}
        </View>

        {/* The facts, one per line, each with its figure at the far end. */}
        <View style={s2.entries}>
          <Entry label={t(lang, 'cardLeftLbl')} value={`${digits(h.daysLeft)} ${t(lang, 'daysUnit')}`} />
          <Entry label={t(lang, 'svcProgressLbl')} value={pct} />
          <Entry label={t(lang, 'leavesLeft')} value={digits(plan.leavesRemaining)} tone={colors.leave} />
          <Entry label={t(lang, 'endsOn')} value={formatDate(s.endDate, lang)} last />
        </View>

        <PeriodPager />

        {finished.length ? (
          <View style={s2.past}>
            <SectionMark>{t(lang, 'pickPeriodLbl')}</SectionMark>
            <Pressable
              onPress={() => setPastOpen((v) => !v)}
              style={s2.pastHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: pastOpen }}
            >
              <Text style={[s2.pastTitle, a]}>{t(lang, 'editPastLbl')}</Text>
              <Icon name={pastOpen ? 'chevDown' : ar ? 'chevLeft' : 'chevRight'} color={colors.muted} size={15} />
            </Pressable>
            {pastOpen ? (
              <>
                <Note>{t(lang, 'editPastHint')}</Note>
                <View style={s2.pickList}>
                  {finished.map((f) => {
                    const ftone = f.period.kind === 'stay' ? colors.stay : colors.leave;
                    const on = f.index === selIndex;
                    return (
                      <Pressable
                        key={`${f.period.kind}-${f.period.start}`}
                        onPress={() => {
                          setPick(f.index);
                          setDateMsg(null);
                        }}
                        style={({ pressed }) => [
                          s2.pickRow,
                          on ? { backgroundColor: colors.surfaceAlt, borderStartColor: ftone, borderStartWidth: 2 } : null,
                          pressed ? { opacity: 0.6 } : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`${t(lang, f.period.kind)} ${formatDate(f.period.start, lang, false)}`}
                        testID={`past-${f.index}`}
                      >
                        <Mark tone={ftone} />
                        <Text style={[s2.pickKind, { color: on ? ftone : colors.textDim }]}>{t(lang, f.period.kind)}</Text>
                        <Text style={[s2.pickRange, tabular]}>
                          {formatDate(f.period.start, lang, false)} {arrowGlyph} {formatDate(f.period.end!, lang, false)}
                        </Text>
                        <Text style={[s2.pickLen, tabular]}>
                          {digits(diffDays(f.period.start, f.period.end!) + 1)} {t(lang, 'daysUnit')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {sel ? (
                  <View style={s2.selBody}>
                    <View style={s2.selDates}>
                      <Pressable
                        onPress={() =>
                          pickDate(sel.period.start, (v) => {
                            if (v === sel.period.start) return;
                            const shift = diffDays(sel.period.start, v);
                            if (!setPeriodDates(sel.index, v, sel.period.end!)) return setDateMsg(t(lang, 'editNoRange'));
                            setDateMsg(pastShift(sel.index, shift));
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${t(lang, 'fromLbl')} ${formatDate(sel.period.start, lang, false)}`}
                      >
                        <Text style={[s2.selDate, tabular]}>{formatDate(sel.period.start, lang, false)}</Text>
                      </Pressable>
                      <Text style={s2.selArrow}>{arrowGlyph}</Text>
                      <Pressable
                        onPress={() =>
                          pickDate(sel.period.end!, (v) => {
                            if (v === sel.period.end) return;
                            const shift = diffDays(sel.period.end!, v);
                            if (!setPeriodDates(sel.index, sel.period.start, v)) return setDateMsg(t(lang, 'editNoRange'));
                            setDateMsg(pastShift(sel.index, shift));
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${t(lang, 'toLbl')} ${formatDate(sel.period.end!, lang)}`}
                      >
                        <Text style={[s2.selDate, tabular]}>{formatDate(sel.period.end!, lang)}</Text>
                      </Pressable>
                      <Text style={[s2.selLen, tabular]}>
                        {digits(selLen)} {t(lang, 'daysUnit')}
                      </Text>
                    </View>
                    <View style={s2.kindLine}>
                      <Text style={[s2.kindLabel, a]}>{t(lang, 'kindLbl')}</Text>
                      <View style={{ width: 160 }}>
                        <Segmented
                          compact
                          value={sel.period.kind}
                          options={[
                            { id: 'stay' as const, label: t(lang, 'stay'), tone: colors.stay },
                            { id: 'leave' as const, label: t(lang, 'leave'), tone: colors.leave },
                          ]}
                          onChange={(k) => {
                            const note = switchKind(sel.index, k);
                            if (note) setDateMsg(kindNoteLine(note, lang, digits));
                          }}
                        />
                      </View>
                    </View>
                    <TextInput
                      value={noteDraft && noteDraft.index === sel.index ? noteDraft.text : sel.period.note ?? ''}
                      onChangeText={(v) => setNoteDraft({ index: sel.index, text: v })}
                      onEndEditing={(e) => setPeriodNoteAt(sel.index, e.nativeEvent.text)}
                      placeholder={t(lang, 'notePh')}
                      placeholderTextColor={colors.muted}
                      multiline
                      style={[s2.noteInput, a]}
                    />
                    <View style={s2.adjustHead}>
                      <Text style={[s2.kindLabel, a]}>{t(lang, 'addDaysLbl')}</Text>
                      {selNet !== 0 ? (
                        <View style={s2.adjustMeta}>
                          <Text style={[s2.netText, { color: selTone }]}>
                            {t(lang, 'adjustedNet')} <Signed value={selNet} digits={digits} style={s2.netNum} /> {t(lang, 'daysUnit')}
                          </Text>
                          <Pressable onPress={() => resetPeriod(sel.index)} hitSlop={8} accessibilityLabel={t(lang, 'resetDefault')}>
                            <Text style={s2.resetText}>{t(lang, 'resetDefault')}</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                    <View style={s2.adjustBtns}>
                      {[-7, -1, 1, 7].map((d) => (
                        <Pressable
                          key={d}
                          onPress={() => {
                            adjust(sel.index, d);
                            setDateMsg(pastShift(sel.index, d));
                          }}
                          style={({ pressed }) => [s2.adjustBtn, pressed ? { opacity: 0.55 } : null]}
                        >
                          <Signed value={d} digits={digits} style={s2.adjustText} />
                        </Pressable>
                      ))}
                    </View>
                    {dateMsg ? <Note>{dateMsg}</Note> : null}
                    <Note>{t(lang, 'shiftNote')}</Note>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}

        {/* Ramadan, kept as its own mark in the record. */}
        <SectionMark>{t(lang, 'ramadanRange')}</SectionMark>
        <Entry
          label={t(lang, 'ramadanRange')}
          sub={`${ram.state === 'in' ? t(lang, 'ramadanEndsIn') : t(lang, 'ramadanStartsIn')} · ${formatDate(ram.range.start, lang, false)} ${t(lang, 'toLbl')} ${formatDate(ram.range.end, lang)}`}
          value={
            ram.state === 'in'
              ? `${t(lang, 'ramadanDayNo')} ${digits(ram.dayNo)} ${t(lang, 'ofN')} ${digits(ram.length)}`
              : `${digits(ram.days)} ${t(lang, 'daysUnit')}`
          }
          tone={colors.ramadan}
          last
        />

        {/* The leaves that are still ahead of him. */}
        <SectionMark>{t(lang, 'nextLeaveLbl')}</SectionMark>
        {leaves.map(({ p }, k) => (
          <Entry
            key={p.start}
            label={p.name ?? `${t(lang, 'leave')} ${digits(k + 1)}`}
            value={`${formatDate(p.start, lang, false)} ${arrowGlyph} ${formatDate(p.end!, lang)}`}
            tone={colors.leave}
          />
        ))}
        <Entry label={t(lang, 'leavesLeft')} value={digits(plan.leavesRemaining)} last />

      </Page>
      <UpdateScreen visible={showUpdates} onClose={() => setShowUpdates(false)} />

      {/* The card is drawn off the page, then handed to the share sheet as a picture. */}
      <View pointerEvents="none" style={s2.offscreen}>
        <PlanCard ref={cardRef} data={cardData(plan, s, today, current, h.daysLeft)} lang={lang} shape={appearance.shape} />
      </View>

      <Modal transparent visible={shareOpen} animationType="slide" onRequestClose={() => setShareOpen(false)}>
        <Pressable style={s2.backdrop} onPress={() => setShareOpen(false)} />
        <View style={s2.sheet}>
          <Text style={[s2.sheetTitle, a]}>{t(lang, 'sharePlanTitle')}</Text>
          <Action
            label={t(lang, 'sharePlan')}
            icon="share"
            onPress={() => {
              setShareOpen(false);
              share();
            }}
          />
          <Action
            label={t(lang, 'shareImage')}
            icon="download"
            strong
            onPress={() => {
              setShareOpen(false);
              if (cardRef.current) void sharePlanImage(cardRef.current, lang).catch(() => {});
            }}
          />
          <Action label={t(lang, 'cancel')} onPress={() => setShareOpen(false)} />
        </View>
      </Modal>
    </>
  );
}

/** The empty page still keeps the record's top line, so it does not look like a different app. */
function Headless() {
  return <View style={{ height: space.md }} />;
}

const makeStyles = () =>
  StyleSheet.create({
    stateRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
    stateLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    stateText: { fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    today: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, flex: 1 },
    stateIcons: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    iconTap: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

    noticeWrap: { marginTop: space.md, borderStartWidth: 2, borderStartColor: colors.stay, paddingStart: space.md },
    noticeTitle: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    noticeBtns: { flexDirection: 'row', gap: space.lg, marginTop: space.sm },
    noticeBtn: { minHeight: 32, justifyContent: 'center' },
    noticeBtnText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },

    hero: {
      marginTop: space.xl,
      marginHorizontal: -geo.gutter,
      paddingHorizontal: geo.gutter,
      paddingVertical: space.xl,
      backgroundColor: colors.surface,
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    heroState: { color: colors.muted, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
    heroNumRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.sm },
    heroNum: { color: colors.text, fontSize: font.display, lineHeight: leading.display, fontWeight: '800', letterSpacing: -1.5 },
    heroUnit: { color: colors.textDim, fontSize: font.heading, lineHeight: leading.heading, fontWeight: '600', marginBottom: 8, flex: 1 },
    heroSub: { color: colors.muted, fontSize: font.label, lineHeight: leading.label, marginTop: space.md },
    heroRule: { width: 56, height: 2, borderRadius: 1, marginTop: space.md },
    heroPeriod: { fontSize: font.tiny, lineHeight: leading.tiny, marginTop: space.sm },
    legend: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.lg, marginTop: space.md },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendSwatch: { width: 9, height: 9, borderRadius: 2, borderWidth: 1, borderColor: colors.bg },
    legendLbl: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    legendVal: { color: colors.text, fontSize: font.tiny, lineHeight: leading.tiny },

    bandWrap: { marginTop: space.xxl },
    peek: { marginTop: space.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingVertical: space.sm, paddingHorizontal: space.md, gap: 3 },
    peekName: { color: colors.text, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
    peekMeta: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    bandLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
    bandLabelsRuled: { marginTop: space.md, paddingBottom: space.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    bandLbl: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },

    entries: { marginTop: space.xl },

    emptyTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginTop: space.xxl },

    past: { marginTop: space.md },
    pastHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
    pastTitle: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    pickList: { marginTop: space.xs },
    pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderStartWidth: 2, borderStartColor: 'transparent', paddingStart: space.sm },
    pickKind: { fontSize: font.label, lineHeight: leading.label, fontWeight: '700', width: 44 },
    pickRange: { color: colors.text, fontSize: font.small, lineHeight: leading.small, flex: 1 },
    pickLen: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },

    selBody: { marginTop: space.sm },
    selDates: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    selDate: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600' },
    selArrow: { color: colors.muted, fontSize: font.small },
    selLen: { color: colors.muted, fontSize: font.small, marginStart: 'auto' },
    kindLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
    kindLabel: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
    noteInput: { color: colors.text, fontSize: font.body, lineHeight: leading.body, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, minHeight: 44, textAlignVertical: 'top' },
    adjustHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md, minHeight: 28 },
    adjustMeta: { flexDirection: 'row', alignItems: 'center', gap: space.md },
    netText: { fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
    netNum: { fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
    resetText: { color: colors.muted, fontSize: font.small },
    adjustBtns: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    adjustBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },
    adjustText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    offscreen: { position: 'absolute', top: 2400, left: 0, width: CARD_W, height: CARD_H },
    backdrop: { flex: 1, backgroundColor: '#000000AA' },
    sheet: { backgroundColor: colors.surface, borderTopColor: colors.borderHi, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: geo.gutter, paddingTop: space.lg, paddingBottom: space.xl },
    sheetTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4, marginBottom: space.sm },
  });
