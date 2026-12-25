import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t, type StringKey } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { WIDGET_DESIGNS, type WidgetDesign } from '../native/designs.ts';
import { listWidgets, openWidgetPicker, setWidgetAlpha, setWidgetColour, type PlacedWidget } from '../native/ajaza.ts';
import { RING_COLOURS } from '../theme/ringPalette.ts';
import { homeSummary } from '../home.ts';
import { formatDate, todayISO } from '../format.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Page, SectionMark } from '../ui/system.tsx';

/**
 * تبويب الويدجت: the ten widgets, what each one answers, and the ones already on his screen.
 *
 * A widget cannot be placed from inside an app - Android owns the drag - so the gallery's button
 * asks the launcher to pin it, which is the closest thing to one tap. Everything else here is
 * the app's own: which colour each placed widget wears.
 */
export function WidgetsScreen() {
  const s = useStyles(makeStyles);
  const a = useAlign();
  const n = useNum();
  const { plan, data, lang } = useApp();
  const today = todayISO();
  const p = plan;
  const [placed, setPlaced] = useState<PlacedWidget[]>(() => listWidgets());
  const [openFor, setOpenFor] = useState<{ id: number; slot: 'period' | 'service' | 'alpha' } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [sheetFor, setSheetFor] = useState<WidgetDesign | null>(null);

  const refresh = useCallback(() => setPlaced(listWidgets()), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  /**
   * Adding a widget is the launcher's job. On his launcher the pin request is refused with a
   * system toast we cannot suppress - a message saying it failed while the widget is on screen -
   * so the button no longer asks to pin. It shows the two steps with this widget's own name, and
   * offers the picker where the launcher has one. The pin code stays in the module, unreachable.
   */
  const add = (d: WidgetDesign) => {
    setSheetFor(d);
    setRefused(false);
    setHint(null);
  };

  const st = data.settings && plan ? homeSummary(p as never, data.settings, today) : null;
  const daysLeft = st && st.state.phase === 'in' ? st.state.periodDaysLeft : 0;
  const pct = st ? Math.round(st.progress * 100) : 0;
  const kindName = st && st.state.phase === 'in' ? t(lang, st.state.kind) : t(lang, 'appName');

  const pick = (id: number, slot: 'period' | 'service', colour: string | null) => {
    setWidgetColour(id, slot, colour ?? '');
    setOpenFor(null);
    setTimeout(refresh, 300);
  };
  const fade = (id: number, step: number) => {
    setWidgetAlpha(id, step);
    setOpenFor(null);
    setTimeout(refresh, 300);
  };

  return (
    <Page>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={[s.title, a]}>{t(lang, 'wTabTitle')}</Text>
        <Text style={[s.lead, a]}>{t(lang, 'wTabLead')}</Text>
        {hint ? <Text style={[s.hint, a]}>{hint}</Text> : null}

        <SectionMark>{t(lang, 'wGallery')}</SectionMark>
        {WIDGET_DESIGNS.map((d) => (
          <View key={d.id} style={s.card}>
            <View style={s.cardHead}>
              <Text style={s.num}>{d.num}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.name, a]}>{t(lang, d.nameKey as StringKey)}</Text>
                <Text style={[s.q, a]}>{t(lang, d.questionKey as StringKey)}</Text>
              </View>
              <Pressable onPress={() => add(d)} style={({ pressed }) => [s.addBtn, pressed ? { opacity: 0.75 } : null]} accessibilityRole="button">
                <Text style={s.addTxt}>{t(lang, 'wAdd')}</Text>
              </Pressable>
            </View>
            <WidgetPreview design={d} daysLeft={daysLeft} pct={pct} kind={kindName} lang={lang} today={today} plan={plan} n={n} />
            <Text style={s.sizes}>{d.sizes}</Text>
          </View>
        ))}

        <SectionMark>{t(lang, 'wPlaced')}</SectionMark>
        {placed.length === 0 ? (
          <Text style={[s.empty, a]}>{t(lang, 'wNonePlaced')}</Text>
        ) : (
          placed.map((w) => {
            const d = WIDGET_DESIGNS.find((x) => x.id === w.design);
            const open = openFor && openFor.id === w.id ? openFor.slot : null;
            const alphaStep = w.alpha ?? 0;
            return (
              <View key={w.id} style={s.placedBlock}>
                <View style={s.placedRow}>
                  <View style={[s.dot, { backgroundColor: w.colour ?? colors.stay }]} />
                  <Text style={[s.placedName, a]}>{d ? t(lang, d.nameKey as StringKey) : w.design}</Text>
                  <Text style={s.placedCol}>{`${t(lang, `wAlpha${alphaStep}` as StringKey)}`}</Text>
                </View>
                <View style={s.placedTools}>
                  <Pressable onPress={() => setOpenFor(open === 'period' ? null : { id: w.id, slot: 'period' })} style={s.toolChip} accessibilityRole="button">
                    <View style={[s.toolDot, { backgroundColor: w.colour ?? colors.stay }]} />
                    <Text style={s.toolTxt}>{t(lang, 'wColourPeriod')}</Text>
                  </Pressable>
                  <Pressable onPress={() => setOpenFor(open === 'service' ? null : { id: w.id, slot: 'service' })} style={s.toolChip} accessibilityRole="button">
                    <View style={[s.toolDot, { backgroundColor: w.serviceColour ?? colors.ringService }]} />
                    <Text style={s.toolTxt}>{t(lang, 'wColourService')}</Text>
                  </Pressable>
                  <Pressable onPress={() => setOpenFor(open === 'alpha' ? null : { id: w.id, slot: 'alpha' })} style={s.toolChip} accessibilityRole="button">
                    <Text style={s.toolTxt}>{`${t(lang, 'wAlpha')} · ${t(lang, `wAlpha${alphaStep}` as StringKey)}`}</Text>
                  </Pressable>
                </View>
                {open === 'alpha' ? (
                  <View style={s.grid}>
                    {[0, 1, 2, 3, 4].map((step) => (
                      <Pressable
                        key={step}
                        onPress={() => fade(w.id, step)}
                        style={[s.alphaChip, step === alphaStep ? { borderColor: colors.text } : null]}
                        accessibilityRole="button"
                      >
                        <View style={[s.alphaSwatch, { opacity: 1 - step * 0.25 }]} />
                        <Text style={s.alphaTxt}>{t(lang, `wAlpha${step}` as StringKey)}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {open === 'period' || open === 'service' ? (
                  <View style={s.grid}>
                    <Pressable onPress={() => pick(w.id, open, null)} style={s.themeChip}>
                      <Text style={s.themeChipTxt}>{t(lang, 'ringFromTheme')}</Text>
                    </Pressable>
                    {RING_COLOURS.map((c) => (
                      <Pressable key={c} onPress={() => pick(w.id, open, c)} style={s.swatchWrap} accessibilityLabel={c.toUpperCase()}>
                        <View style={[s.swatch, { backgroundColor: c }]} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
        <Text style={[s.hint, a]}>{t(lang, 'widgetTapHint')}</Text>
      </ScrollView>

      <Modal visible={sheetFor !== null} transparent animationType="fade" onRequestClose={() => setSheetFor(null)}>
        <Pressable style={s.sheetWrap} onPress={() => setSheetFor(null)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={[s.sheetTitle, a]}>{t(lang, 'wSheetTitle')}</Text>
            <View style={s.sheetStep}>
              <Text style={s.sheetNum}>1</Text>
              <Text style={[s.sheetTxt, a]}>{t(lang, 'wSheetStep1')}</Text>
            </View>
            <View style={s.sheetStep}>
              <Text style={s.sheetNum}>2</Text>
              <Text style={[s.sheetTxt, a]}>
                {`${t(lang, 'wSheetStep2')}${sheetFor ? t(lang, sheetFor.nameKey as StringKey) : ''}${t(lang, 'wSheetStep2End')}`}
              </Text>
            </View>
            <View style={s.sheetActions}>
              <Pressable
                onPress={() => {
                  if (!openWidgetPicker()) setRefused(true);
                }}
                style={({ pressed }) => [s.sheetGhost, pressed ? { opacity: 0.8 } : null]}
                accessibilityRole="button"
              >
                <Text style={s.sheetGhostTxt}>{t(lang, 'wOpenPicker')}</Text>
              </Pressable>
              <Pressable onPress={() => setSheetFor(null)} style={({ pressed }) => [s.sheetDone, pressed ? { opacity: 0.85 } : null]} accessibilityRole="button">
                <Text style={s.sheetDoneTxt}>{t(lang, 'wDone')}</Text>
              </Pressable>
            </View>
            {refused ? <Text style={[s.sheetNote, a]}>{t(lang, 'wPinNo')}</Text> : null}
          </Pressable>
        </Pressable>
      </Modal>
    </Page>
  );
}

/** A small, honest drawing of what the widget looks like, at the app's own colours. */
function WidgetPreview({
  design,
  daysLeft,
  pct,
  kind,
  lang,
  today,
  plan,
  n,
}: {
  design: WidgetDesign;
  daysLeft: number;
  pct: number;
  kind: string;
  lang: 'ar' | 'en';
  today: string;
  plan: NonNullable<ReturnType<typeof useApp>['plan']> | null;
  n: (v: number | string) => string;
}) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  const periods = plan?.periods ?? [];
  const next = periods.find((p) => p.start > today) ?? null;
  const nextLeave = periods.find((p) => p.kind === 'leave' && p.start > today) ?? null;
  const barW = `${Math.max(3, Math.min(100, pct))}%` as const;

  switch (design.preview) {
    case 'big':
      return (
        <View style={s.pv}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={s.pvBig}>{n(daysLeft)}</Text>
            <Text style={s.pvCap}>{t(lang, 'daysLeftUnit')}</Text>
          </View>
          <Text style={[s.pvMute, a]}>{kind}</Text>
        </View>
      );
    case 'ring':
      return (
        <View style={s.pv}>
          <View style={s.ringWrap}>
            <View style={s.ringOuter} />
            <View style={s.ringInner} />
            <Text style={s.ringTxt}>{n(pct)}٪</Text>
          </View>
        </View>
      );
    case 'card':
      return (
        <View style={[s.pv, { justifyContent: 'space-between', height: 96 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={s.dot} />
            <Text style={s.pvText}>{kind}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={s.pvBig}>{n(daysLeft)}</Text>
            <Text style={s.pvCap}>{t(lang, 'daysLeftUnit')}</Text>
          </View>
          <Text style={[s.pvMute, a]}>{next ? formatDate(next.start, lang, false) : ''}</Text>
        </View>
      );
    case 'next':
      return (
        <View style={[s.pv, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <View>
            <Text style={s.pvMute}>{t(lang, 'wNextLbl')}</Text>
            <Text style={s.pvText}>{next ? t(lang, next.kind) : ''}</Text>
          </View>
          <Text style={[s.pvAccent, a]}>{next ? formatDate(next.start, lang, false) : ''}</Text>
        </View>
      );
    case 'leaves':
      return (
        <View style={[s.pv, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Text style={s.pvBig}>{n(plan?.leavesRemaining ?? 0)}</Text>
          <View>
            <Text style={s.pvCap}>{t(lang, 'widgetLeavesLeft')}</Text>
            <Text style={s.pvMute}>{nextLeave ? `${t(lang, 'widgetLastLeave')} ${formatDate(nextLeave.start, lang, false)}` : ''}</Text>
          </View>
        </View>
      );
    case 'periodbar':
      return (
        <View style={[s.pv, { justifyContent: 'center', gap: 8 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.pvText}>{kind}</Text>
            <Text style={s.pvAccent}>{`${n(pct)}٪`}</Text>
          </View>
          <View style={s.track}>
            <View style={[s.fill, { width: barW }]} />
          </View>
        </View>
      );
    case 'today':
      return (
        <View style={[s.pv, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={s.pvMute}>{t(lang, 'widgetTodayLbl')}</Text>
          <Text style={s.pvBig}>{today.slice(8, 10)}</Text>
          <Text style={s.pvAccent}>{formatDate(today, lang, false).split(' ')[1] ?? ''}</Text>
        </View>
      );
    case 'strip':
      return (
        <View style={[s.pv, { justifyContent: 'center', gap: 8 }]}>
          <View style={s.strip}>
            {periods.slice(0, 10).map((p, i) => (
              <View key={i} style={{ flex: Math.max(2, Math.min(40, 6)), height: 10, backgroundColor: p.kind === 'leave' ? colors.leave : colors.stay }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.pvMute}>{data_start(plan)}</Text>
            <Text style={s.pvMute}>{data_end(plan)}</Text>
          </View>
        </View>
      );
    case 'nextleave':
      return (
        <View style={[s.pv, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={s.pvMute}>{t(lang, 'widgetNextLeave')}</Text>
          <Text style={s.pvBig}>{nextLeave ? formatDate(nextLeave.start, lang, false).split(' ')[0] : '—'}</Text>
          <Text style={s.pvAccent}>{nextLeave ? formatDate(nextLeave.start, lang, false).split(' ')[1] ?? '' : ''}</Text>
        </View>
      );
    default:
      return (
        <View style={[s.pv, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={s.pvBig}>{n(daysLeft)}</Text>
        </View>
      );
  }
}

const data_start = (plan: NonNullable<ReturnType<typeof useApp>['plan']> | null) => (plan?.periods[0] ? formatDate(plan.periods[0].start, 'ar', false) : '');
const data_end = (plan: NonNullable<ReturnType<typeof useApp>['plan']> | null) => {
  const last = plan?.periods[plan.periods.length - 1];
  return last ? formatDate(last.end ?? last.start, 'ar', false) : '';
};

const makeStyles = () =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginTop: space.md },
    lead: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 4, marginBottom: space.md },
    hint: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, marginTop: space.md },
    card: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, gap: space.sm },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    num: { color: colors.muted, fontSize: font.tiny, width: 18 },
    name: { color: colors.text, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
    q: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    addBtn: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
    addTxt: { color: colors.onAccent, fontSize: font.small, fontWeight: '700' },
    pv: { backgroundColor: colors.bg, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: space.md, minHeight: 64 },
    pvBig: { color: colors.text, fontSize: 30, fontWeight: '300' },
    pvCap: { color: colors.muted, fontSize: font.tiny },
    pvMute: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    pvText: { color: colors.text, fontSize: font.small },
    pvAccent: { color: colors.leave, fontSize: font.small },
    ringWrap: { alignSelf: 'center', width: 74, height: 74, alignItems: 'center', justifyContent: 'center' },
    ringOuter: { position: 'absolute', width: 74, height: 74, borderRadius: 37, borderWidth: 6, borderColor: colors.surfaceHi },
    ringInner: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: colors.leave },
    ringTxt: { color: colors.text, fontSize: font.value },
    track: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceHi, overflow: 'hidden' },
    fill: { height: 4, borderRadius: 2, backgroundColor: colors.leave },
    strip: { flexDirection: 'row-reverse', height: 10, borderRadius: 3, overflow: 'hidden', gap: 2 },
    sizes: { color: colors.muted, fontSize: font.tiny },
    empty: { color: colors.muted, fontSize: font.small, marginBottom: space.sm },
    placedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.leave },
    placedName: { flex: 1, color: colors.text, fontSize: font.small },
    placedCol: { color: colors.muted, fontSize: font.tiny },
    placedTap: { paddingHorizontal: space.sm },
    placedEdit: { color: colors.leave, fontSize: font.tiny },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
    themeChip: { borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, paddingHorizontal: space.md, paddingVertical: 6, width: '100%' },
    themeChipTxt: { color: colors.text, fontSize: font.tiny, textAlign: 'center' },
    swatchWrap: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    swatch: { width: 22, height: 22, borderRadius: 11 },
    placedBlock: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingBottom: space.sm },
    placedTools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 6 },
    toolChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
    toolDot: { width: 8, height: 8, borderRadius: 4 },
    toolTxt: { color: colors.text, fontSize: font.tiny },
    alphaChip: { alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 8 },
    alphaSwatch: { width: 22, height: 14, borderRadius: 3, backgroundColor: colors.surfaceHi },
    alphaTxt: { color: colors.muted, fontSize: 10 },
    sheetWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: colors.surfaceAlt, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: space.lg, gap: space.md },
    sheetTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
    sheetStep: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
    sheetNum: { color: colors.muted, fontSize: font.small, width: 14 },
    sheetTxt: { flex: 1, color: colors.textDim, fontSize: font.body, lineHeight: leading.body },
    sheetActions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
    sheetGhost: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 8 },
    sheetGhostTxt: { color: colors.text, fontSize: font.small },
    sheetDone: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 8 },
    sheetDoneTxt: { color: colors.onAccent, fontSize: font.small, fontWeight: '700' },
    sheetNote: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    fallback: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, gap: space.sm },
    fallbackTxt: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small },
    fallbackBtn: { alignSelf: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 7 },
    fallbackBtnTxt: { color: colors.text, fontSize: font.small },
  });
