import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Entry, Figure, Note, Page, SectionMark, Signed, ltr, tabular } from '../ui/system.tsx';
import { ServiceShape } from '../ui/shapes.tsx';
import { formatDate, todayISO } from '../format.ts';
import { addDays } from '../engine/dates.ts';
import { monthsDays } from '../engine/span.ts';
import { GREG_MONTHS } from '../calendar/names.ts';
import { suggestLeaves } from '../engine/suggest.ts';
import { forecastNext } from '../engine/forecast.ts';
import { usePickDate } from '../ui/DateSheet.tsx';
import type { ISODate } from '../engine/dates.ts';

/**
 * The totals page of the record. It opens with the same band as Home, so the numbers below it
 * are read against the service they measure, and every figure sits at the far end of its line.
 */
export function StatsScreen({ initialExtra = 0 }: { initialExtra?: number } = {}) {
  const s = useStyles(makeStyles);
  const { lang, stats, data, plan, appearance, current } = useApp();
  const a = useAlign();
  const n = useNum();
  const digits = (v: number | string) => n(v);
  const today = todayISO();
  const [target, setTarget] = useState<ISODate | null>(null);
  const [extra, setExtra] = useState(initialExtra);
  const pickDate = usePickDate();

  if (!stats) {
    return (
      <Page>
        <Text style={[s.title, a]}>{t(lang, 'stats')}</Text>
        <Note>{t(lang, 'emptyStatsBody')}</Note>
      </Page>
    );
  }
  const st = stats;
  const days = t(lang, 'daysUnit');
  const span = monthsDays(today, data.settings!.endDate);
  const suggestion = target && data.settings ? suggestLeaves(data.settings, data.log, today, target) : null;
  // The next period that is still ahead of him, which is what the forecast varies.
  const nextAt = plan && plan.periods.length ? Math.min(plan.projectedFrom, plan.periods.length - 1) : null;
  const fc = plan && data.settings && nextAt !== null ? forecastNext(data.settings, data.log, nextAt, extra) : null;

  return (
    <Page>
      <Text style={[s.title, a]}>{t(lang, 'stats')}</Text>

      <View style={s.hero}>
        <Figure
          value={ltr(digits(st.left))}
          unit={t(lang, 'serviceDaysLeft')}
          sub={`${digits(st.served)} ${days} ${t(lang, 'svcPassed')} \u00b7 ${digits(st.total)} ${days} ${t(lang, 'totalLbl')}`}
        />
        {/* Which period he is in, by the name he gave it. */}
        {plan && current >= 0 && plan.periods[current] ? (
          <Note>{plan.periods[current].name ?? t(lang, plan.periods[current].kind)}</Note>
        ) : null}
      </View>
      {plan ? (
        <View style={s.bandWrap}>
          <ServiceShape
            shape={appearance.shape}
            periods={plan.periods.map((p) => ({ kind: p.kind, start: p.start, end: p.end }))}
            today={today}
            progress={st.total ? st.served / st.total : 0}
            rule
            tone={plan.periods[current]?.kind === 'stay' ? colors.stay : colors.leave}
            label={t(lang, 'svcProgressLbl')}
          />
        </View>
      ) : null}

      <SectionMark>{t(lang, 'serviceLbl')}</SectionMark>
      <Entry label={t(lang, 'svcPassed')} value={`${digits(st.served)} ${days}`} />
      <Entry label={t(lang, 'svcLeft')} value={`${digits(st.left)} ${days}`} tone={colors.leave} />
      <Entry label={t(lang, 'totalLbl')} value={`${digits(st.total)} ${days}`} />
      {span.months > 0 || span.days > 0 ? (
        <Entry
          label={t(lang, 'leftLbl')}
          value={`${digits(span.months)} ${t(lang, span.months === 1 ? 'monthUnit' : 'monthsUnit')} ${t(lang, 'andWord')} ${digits(span.days)} ${days}`}
          last
        />
      ) : null}

      <SectionMark>{t(lang, 'leaveStats')}</SectionMark>
      <Entry label={t(lang, 'leavesTakenLbl')} value={digits(st.leaves)} />
      <Entry label={t(lang, 'leaveDaysLbl')} value={`${digits(st.leaveDays)} ${days}`} tone={colors.leave} />
      <Entry label={t(lang, 'avgLeaveLbl')} value={`${digits(st.avgLeave)} ${days}`} />
      <Entry label={t(lang, 'longestLeaveLbl')} value={`${digits(st.longestLeave)} ${days}`} />
      <Entry label={t(lang, 'staysLbl')} value={digits(st.stays)} />
      <Entry label={t(lang, 'longestStayLbl')} value={`${digits(st.longestStay)} ${days}`} last />

      <SectionMark>{t(lang, 'monthChartLbl')}</SectionMark>
      {/* The service as one band with the leave blocks showing. A chart of eleven equal bars
          would say nothing, so a number appears only where the real month differs from the plan. */}
      {plan ? (
        <View style={s.chartBand}>
          <ServiceShape
            shape={appearance.shape === 'figure' ? 'band' : appearance.shape}
            periods={plan.periods.map((p) => ({ kind: p.kind, start: p.start, end: p.end }))}
            today={today}
            progress={st.total ? st.served / st.total : 0}
          />
        </View>
      ) : null}
      {(() => {
        const tally = (rows: { kind: string; start: string; end?: string }[]) => {
          const m = new Map<string, number>();
          for (const p of rows) {
            if (p.kind !== 'leave') continue;
            // A leave that is still running counts up to today, not into the future.
            const stop = p.end ?? today;
            if (p.start > stop) continue;
            let d = p.start;
            while (d <= stop) {
              const k = d.slice(0, 7);
              m.set(k, (m.get(k) ?? 0) + 1);
              d = addDays(d, 1);
            }
          }
          return m;
        };
        const planned = tally(plan ? plan.periods : []);
        const real = tally(data.log ?? []);
        const thisMonth = today.slice(0, 7);
        const keys = [...new Set([...planned.keys(), ...real.keys()])].filter((k) => k <= thisMonth).sort();
        const diffs = keys.map((k) => ({ k, plan: planned.get(k) ?? 0, real: real.get(k) ?? 0 })).filter((x) => x.plan !== x.real);
        if (!diffs.length) return <Note>{t(lang, 'monthChartHint')}</Note>;
        return (
          <View>
            {diffs.map((x) => (
              <Entry
                key={x.k}
                label={`${GREG_MONTHS[lang][Number(x.k.slice(5, 7)) - 1]} ${x.k.slice(0, 4)}`}
                sub={`${t(lang, 'expected')} ${digits(x.plan)} · ${t(lang, 'actual')} ${digits(x.real)}`}
                value={<Signed value={x.real - x.plan} digits={digits} style={s.diff} />}
                tone={x.real > x.plan ? colors.leave : colors.stay}
              />
            ))}
          </View>
        );
      })()}

      <SectionMark>{t(lang, 'byTypeLbl')}</SectionMark>
      <Entry label={t(lang, 'normalLeave')} value={`${digits(st.byType.normal)} ${days}`} />
      <Entry label={t(lang, 'sickLeave')} value={`${digits(st.byType.sick)} ${days}`} />
      <Entry label={t(lang, 'casualLeave')} value={`${digits(st.byType.casual)} ${days}`} last />

      <SectionMark>{`${t(lang, 'yearBalanceLbl')} ${digits(st.year)}`}</SectionMark>
      <Entry label={t(lang, 'usedLbl')} value={`${digits(st.yearUsed)} ${days}`} tone={colors.stay} last />

      <SectionMark>{t(lang, 'passesLbl')}</SectionMark>
      <Entry label={t(lang, 'passDaysLbl')} value={`${digits(st.passDays)} ${days}`} last />

      <SectionMark>{t(lang, 'milestonesLbl')}</SectionMark>
      <Entry label={t(lang, 'halfServiceLbl')} value={formatDate(st.halfService, lang)} />
      <Entry label={t(lang, 'last100Lbl')} value={formatDate(st.last100, lang)} />
      {st.lastLeaveStart ? <Entry label={t(lang, 'lastLeaveLbl')} value={formatDate(st.lastLeaveStart, lang)} last /> : null}

      <SectionMark>{t(lang, 'suggestLbl')}</SectionMark>
      <Note>{t(lang, 'suggestHint')}</Note>
      <Pressable
        onPress={() => pickDate(target ?? data.settings!.endDate, (v) => setTarget(v), t(lang, 'suggestLbl'))}
        style={({ pressed }) => [s.target, pressed ? { opacity: 0.6 } : null]}
        accessibilityRole="button"
        accessibilityLabel={t(lang, 'suggestLbl')}
        testID="suggest-target"
      >
        <Text style={[s.targetText, a, tabular]}>{target ? formatDate(target, lang) : t(lang, 'pickDayTitle')}</Text>
      </Pressable>
      {suggestion ? (
        suggestion.needDays === 0 ? (
          <Note>{t(lang, 'suggestNone')}</Note>
        ) : !suggestion.possible ? (
          <Note tone={colors.danger}>{t(lang, 'suggestImpossible')}</Note>
        ) : (
          <View>
            <Entry label={t(lang, 'suggestNeed')} value={`${digits(suggestion.needDays)} ${days}`} tone={colors.leave} />
            {suggestion.blocks.map((b) => (
              <Entry
                key={b.start}
                label={`${formatDate(b.start, lang, false)} \u2190 ${formatDate(b.end, lang, false)}`}
                value={<Signed value={b.extra} digits={digits} style={s.plus} />}
                tone={colors.leave}
              />
            ))}
          </View>
        )
      ) : null}
      {plan && data.settings && nextAt !== null ? (
        <>
          <SectionMark>{t(lang, 'forecastLbl')}</SectionMark>
          <Note>{t(lang, 'forecastHint')}</Note>
          <Entry
            label={`${t(lang, 'forecastNextLbl')} · ${plan.periods[nextAt].name ?? t(lang, plan.periods[nextAt].kind)}`}
            value={<Signed value={extra} digits={digits} style={s.plus} />}
            last
          />
          <View style={s.fcBtns}>
            {[-5, -1, 1, 5].map((d) => (
              <Pressable
                key={d}
                onPress={() => setExtra((v) => Math.max(-20, Math.min(30, v + d)))}
                style={({ pressed }) => [s.fcBtn, pressed ? { opacity: 0.55 } : null]}
                accessibilityLabel={`${t(lang, 'forecastNextLbl')} ${d}`}
              >
                <Signed value={d} digits={digits} style={s.fcText} />
              </Pressable>
            ))}
            {extra !== 0 ? (
              <Pressable onPress={() => setExtra(0)} style={({ pressed }) => [s.fcBtn, pressed ? { opacity: 0.55 } : null]} accessibilityLabel={t(lang, 'resetLbl')}>
                <Text style={s.fcReset}>{t(lang, 'resetLbl')}</Text>
              </Pressable>
            ) : null}
          </View>
          {fc && fc.moved.afterStart ? (
            <>
              <Entry
                label={t(lang, 'forecastShift')}
                value={formatDate(fc.moved.afterStart, lang)}
                sub={extra !== 0 && fc.base.afterStart ? `${t(lang, 'wasLbl')} ${formatDate(fc.base.afterStart, lang)}` : undefined}
              />
              <Entry
                label={t(lang, 'forecastLeaves')}
                value={digits(fc.moved.leavesRemaining)}
                tone={colors.leave}
                sub={extra !== 0 ? `${t(lang, 'wasLbl')} ${digits(fc.base.leavesRemaining)}` : undefined}
              />
              <Entry
                label={t(lang, 'forecastLastLeave')}
                value={fc.moved.lastLeaveStart ? formatDate(fc.moved.lastLeaveStart, lang) : '—'}
                sub={extra !== 0 && fc.base.lastLeaveStart ? `${t(lang, 'wasLbl')} ${formatDate(fc.base.lastLeaveStart, lang)}` : undefined}
                last
              />
              {extra === 0 ? <Note>{t(lang, 'forecastSame')}</Note> : null}
            </>
          ) : null}
        </>
      ) : null}
      <View style={{ height: space.xl }} />
    </Page>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4 },
    hero: { marginTop: space.lg },
    bandWrap: { marginTop: space.lg },
    fcBtns: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    fcBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },
    fcText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    fcReset: { color: colors.muted, fontSize: font.small },
    chartBand: { marginTop: space.md },
    diff: { fontSize: font.value, lineHeight: leading.value, fontWeight: '700' },
    target: { marginTop: space.sm, minHeight: 44, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi },
    targetText: { color: colors.text, fontSize: font.value, lineHeight: leading.value, fontWeight: '700' },
    plus: { color: colors.leave, fontSize: font.value, lineHeight: leading.value, fontWeight: '700' },
  });
