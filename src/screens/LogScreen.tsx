import { useState } from 'react';
import { Alert, LayoutAnimation, Modal, Platform, Pressable, StyleSheet, Text, TextInput, UIManager, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { formatDate } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { isCorrected } from '../data/recordMigration.ts';
import { nextEntryDefaults } from '../engine/history.ts';
import { ImportScreen } from './ImportScreen.tsx';
import { RebuildSheet } from './RebuildSheet.tsx';
import { DateField } from '../ui/DateField.tsx';
import type { Period } from '../engine/cycle.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Entry, Mark, Note, Page, SectionMark, Segmented, Signed, ltr, tabular } from '../ui/system.tsx';
import { Icon } from '../ui/Icon.tsx';

/** The few ways he changes a period's length, in the record's own blocks. */
function Controls({ index, kind, tone }: { index: number; kind: Period['kind']; tone: string }) {
  const s = useStyles(makeStyles);
  const { adjust, lang } = useApp();
  const n = useNum();
  const [custom, setCustom] = useState('');
  const parsed = parseInt(custom, 10);
  const valid = Number.isInteger(parsed) && parsed > 0;
  return (
    <View style={{ marginTop: space.md }}>
      <Text style={s.fieldLabel}>{kind === 'stay' ? t(lang, 'addStayDays') : t(lang, 'changeLeaveDays')}</Text>
      <View style={s.adjustBtns}>
        {[1, 2, 5, 10].map((d) => (
          <Pressable key={d} onPress={() => adjust(index, d)} style={({ pressed }) => [s.adjustBtn, pressed ? { opacity: 0.55 } : null]}>
            <Signed value={d} digits={(v) => n(v)} style={s.adjustText} />
          </Pressable>
        ))}
      </View>
      <View style={s.customRow}>
        <TextInput
          value={custom}
          onChangeText={(v) => setCustom(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={t(lang, 'anyNumber')}
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        <Pressable onPress={() => valid && adjust(index, -parsed)} style={s.stepBtn} hitSlop={6}>
          <Icon name="minus" color={colors.textDim} size={16} />
        </Pressable>
        <Pressable onPress={() => valid && adjust(index, parsed)} style={s.stepBtn} hitSlop={6}>
          <Icon name="plus" color={colors.textDim} size={16} />
        </Pressable>
      </View>
    </View>
  );
}

/** Everything he can change about one period, as fields on ruled lines. */
function EditPeriod({ index, p, tone }: { index: number; p: Period; tone: string }) {
  const s = useStyles(makeStyles);
  const { lang, renamePeriodAt, setPeriodNoteAt, setPeriodDates } = useApp();
  const [name, setName] = useState(p.name ?? '');
  const [note, setNote] = useState(p.note ?? '');
  const [start, setStart] = useState(p.start);
  const [end, setEnd] = useState(p.end ?? p.start);
  const [bad, setBad] = useState(false);
  const a = useAlign();
  const save = () => {
    renamePeriodAt(index, name);
    setPeriodNoteAt(index, note);
    const ok = setPeriodDates(index, start, end);
    setBad(!ok);
  };
  return (
    <View style={{ marginTop: space.md }}>
      <Text style={s.fieldLabel}>{t(lang, 'cardName')}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t(lang, 'cardNamePh')}
        placeholderTextColor={colors.muted}
        style={[s.inputWide, a]}
      />
      <Text style={s.fieldLabel}>{t(lang, 'noteLbl')}</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t(lang, 'notePh')}
        placeholderTextColor={colors.muted}
        multiline
        style={[s.inputWide, a, { minHeight: 40, textAlignVertical: 'top' }]}
      />
      <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
      <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} />
      {bad ? <Note tone={colors.danger}>{t(lang, 'badEntry')}</Note> : null}
      <Action label={t(lang, 'saveReplan')} tone={tone} onPress={save} icon="chevRight" />
    </View>
  );
}

function PastSheet({ onClose }: { onClose(): void }) {
  const s = useStyles(makeStyles);
  const { data, lang, addPast } = useApp();
  const a = useAlign();
  const def = nextEntryDefaults(data.settings!, data.log);
  const [kind, setKind] = useState<Period['kind']>(def.kind);
  const [start, setStart] = useState(def.start);
  const [end, setEnd] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const tone = kind === 'stay' ? colors.stay : colors.leave;
  const save = () => {
    const ok = addPast(end ? { kind, start, end } : { kind, start });
    if (ok) onClose();
    else setBad(true);
  };
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <Text style={[s.sheetTitle, a]}>{t(lang, 'pastTitle')}</Text>
        <View style={{ marginBottom: space.md }}>
          <Segmented
            value={kind}
            options={[
              { id: 'stay' as const, label: t(lang, 'stay'), tone: colors.stay },
              { id: 'leave' as const, label: t(lang, 'leave'), tone: colors.leave },
            ]}
            onChange={setKind}
          />
        </View>
        <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
        {end ? <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} /> : null}
        <View style={{ marginTop: space.md }}>
          <Segmented
            compact
            value={end ? 'to' : 'open'}
            options={[
              { id: 'open' as const, label: t(lang, 'stillRunning') },
              { id: 'to' as const, label: t(lang, 'toLbl') },
            ]}
            onChange={(v) => setEnd(v === 'open' ? null : (end ?? addDays(start, 14)))}
          />
        </View>
        {bad ? <Note tone={colors.danger}>{t(lang, 'badEntry')}</Note> : null}
        <Action label={t(lang, 'saveReplan')} tone={tone} onPress={save} icon="chevRight" />
      </View>
    </Modal>
  );
}

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);

/**
 * The log is the record itself: one continuous coloured line down the margin, one entry per
 * period, a mark where each period starts. A finished period stays folded to its one line and
 * opens in place when he taps it.
 */
export function LogScreen() {
  const s = useStyles(makeStyles);
  const { plan, data, lang, current, endRunning, removeLast, restoreRecord, applyCorrection } = useApp();
  const n = useNum();
  const digits = (v: number | string) => n(v);
  const [sheet, setSheet] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const a = useAlign();
  const ar = lang === 'ar';
  const arrow = ar ? '\u2190' : '\u2192';
  const [open, setOpen] = useState<number | null>(null);
  const toggle = (i: number, expanded: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(expanded === i ? -2 : i);
  };
  if (!plan || !data.settings) {
    return (
      <Page>
        <Text style={[s.title, a]}>{t(lang, 'logTitle')}</Text>
        <Note>{t(lang, 'emptyLogBody')}</Note>
        <Action label={t(lang, 'addPast')} onPress={() => setSheet(true)} icon="chevRight" strong />
        {sheet ? <PastSheet onClose={() => setSheet(false)} /> : null}
      </Page>
    );
  }
  const loggedCount = data.log.length;
  const running = data.log.length > 0 && data.log[data.log.length - 1].end === undefined ? data.log.length - 1 : -1;
  const expanded = open ?? current;

  const ordinals: number[] = [];
  const seen = { stay: 0, leave: 0 };
  plan.periods.forEach((q) => {
    seen[q.kind] += 1;
    ordinals.push(seen[q.kind]);
  });

  return (
    <Page>
      <Text style={[s.title, a]}>{t(lang, 'logTitle')}</Text>
      <Text style={[s.sub, a, tabular]}>{`${digits(plan.periods.length)} ${t(lang, 'periodWord')} · ${digits(plan.leavesRemaining)} ${t(lang, 'leavesLeft')}`}</Text>

      <View style={s.record}>
        <View style={s.recordLine} />
        {plan.periods.map((p, i) => {
          const tone = p.kind === 'stay' ? colors.stay : colors.leave;
          const displayName = p.name ?? `${t(lang, p.kind)} ${digits(ordinals[i])}`;
          const isLogged = i < loggedCount;
          const isCurrent = i === current;
          const len = diffDays(p.start, p.end!) + 1;
          const state = isCurrent ? t(lang, 'running') : isLogged ? t(lang, 'actual') : t(lang, 'expected');
          const isOpen = isLogged && expanded === i;
          const compact = isLogged && !isCurrent && !isOpen;
          return (
            <View key={`${p.kind}-${p.start}`} style={s.entryWrap}>
              <View style={[s.node, { backgroundColor: tone }]} />
              {compact ? (
                <Pressable
                  onPress={() => toggle(i, expanded)}
                  style={({ pressed }) => [s.lineRow, pressed ? { opacity: 0.6 } : null]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: false }}
                  accessibilityLabel={`${displayName} ${formatDate(p.start, lang, false)}`}
                >
                  <Text style={[s.lineKind, { color: tone }]}>{displayName}</Text>
                  <Text style={[s.lineRange, tabular]} numberOfLines={1}>
                    {formatDate(p.start, lang, false)} {arrow} {formatDate(p.end!, lang)}
                  </Text>
                  <Text style={[s.lineLen, tabular]}>
                    {digits(len)} {t(lang, 'daysUnit')}
                  </Text>
                </Pressable>
              ) : (
              <Pressable
                onPress={isLogged ? () => toggle(i, expanded) : undefined}
                style={({ pressed }) => [s.entry, isCurrent ? s.entryCurrent : null, pressed && isLogged ? { opacity: 0.6 } : null]}
                accessibilityRole={isLogged ? 'button' : undefined}
                accessibilityState={isLogged ? { expanded: isOpen } : undefined}
                accessibilityLabel={`${displayName} ${formatDate(p.start, lang, false)}`}
              >
                <View style={s.entryHead}>
                  <Text style={[s.kind, { color: tone }]}>{displayName}</Text>
                  <Text style={[s.state, tabular]}>{state}</Text>
                </View>
                <Text style={[s.range, tabular]}>
                  {formatDate(p.start, lang, false)} {arrow} {formatDate(p.end!, lang)}
                </Text>
                <Text style={[s.meta, tabular]}>
                  {digits(len)} {t(lang, 'daysUnit')}
                </Text>
                {p.note && !isOpen ? <Text style={[s.note, a]}>{p.note}</Text> : null}
              </Pressable>
              )}
              {isOpen ? (
                <View style={s.editor}>
                  <Controls index={i} kind={p.kind} tone={tone} />
                  <EditPeriod key={`${p.start}-${p.end ?? 'open'}`} index={i} p={p} tone={tone} />
                  <Note>{t(lang, 'shiftNote')}</Note>
                  {i === running ? <Action label={p.kind === 'stay' ? t(lang, 'endNowStay') : t(lang, 'endNowLeave')} onPress={endRunning} icon="chevRight" /> : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <Action label={t(lang, 'addPast')} onPress={() => setSheet(true)} icon="chevRight" strong />
      <Action label={t(lang, 'importLbl')} onPress={() => setImportOpen(true)} icon="file" />
      <Action label={t(lang, 'rebuildLbl')} onPress={() => setRebuildOpen(true)} icon="chevRight" />
      {data.recordBackup ? (
        <Pressable
          onPress={() => {
            // One row, two directions: after a restore it offers the correction back.
            const fixed = data.settings ? isCorrected(data.settings.startDate, data.log) : true;
            const lbl = fixed ? t(lang, 'restoreOldLbl') : t(lang, 'applyFixLbl');
            const msg = fixed ? t(lang, 'restoreOldMsg') : t(lang, 'applyFixMsg');
            Alert.alert(lbl, msg, [
              { text: t(lang, 'cancel'), style: 'cancel' },
              { text: lbl, style: 'destructive', onPress: () => (fixed ? restoreRecord() : applyCorrection()) },
            ]);
          }}
          style={s.delRow}
        >
          <Text style={[s.del, a]}>{data.settings && isCorrected(data.settings.startDate, data.log) ? t(lang, 'restoreOldLbl') : t(lang, 'applyFixLbl')}</Text>
        </Pressable>
      ) : null}
      {data.log.length > 1 ? (
        <Pressable
          onPress={() =>
            Alert.alert(t(lang, 'deleteLast'), t(lang, 'confirmDelete'), [
              { text: t(lang, 'cancel'), style: 'cancel' },
              { text: t(lang, 'deleteLbl'), style: 'destructive', onPress: removeLast },
            ])
          }
          style={s.delRow}
        >
          <Text style={[s.del, a]}>{t(lang, 'deleteLast')}</Text>
        </Pressable>
      ) : null}

      <SectionMark>{t(lang, 'totalLbl')}</SectionMark>
      <Entry label={t(lang, 'leavesLeft')} value={digits(plan.leavesRemaining)} tone={colors.leave} />
      <Entry label={t(lang, 'gained')} value={digits(plan.daysGained)} tone={plan.daysGained < 0 ? colors.stay : colors.leave} />
      {plan.lastReturn ? <Entry label={t(lang, 'lastReturn')} value={formatDate(plan.lastReturn, lang)} last /> : null}

      {sheet ? <PastSheet onClose={() => setSheet(false)} /> : null}
      {importOpen ? <ImportScreen visible onClose={() => setImportOpen(false)} /> : null}
      {rebuildOpen ? <RebuildSheet onClose={() => setRebuildOpen(false)} /> : null}
    </Page>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4 },
    sub: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 2 },

    record: { marginTop: space.lg, paddingStart: 22 },
    recordLine: { position: 'absolute', top: 6, bottom: 6, start: 5, width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
    entryWrap: {},
    node: { position: 'absolute', start: -20, top: 18, width: 7, height: 7, borderRadius: 1, zIndex: 2 },
    entry: { paddingTop: space.md, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    lineRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    lineKind: { fontSize: font.small, lineHeight: leading.small, fontWeight: '700', width: 56 },
    lineRange: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small, flex: 1 },
    lineLen: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
    entryCurrent: { backgroundColor: colors.surface, marginStart: -space.md, paddingStart: space.md, marginEnd: -space.xs, paddingEnd: space.xs },
    entryHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    kind: { fontSize: font.body, lineHeight: leading.body, fontWeight: '700', flex: 1 },
    state: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    range: { color: colors.text, fontSize: font.value, lineHeight: leading.value, fontWeight: '600', marginTop: 3 },
    meta: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 2 },
    note: { color: colors.textDim, fontSize: font.small, lineHeight: leading.small, marginTop: 4 },
    editor: { paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },

    fieldLabel: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.md },
    kindLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
    adjustBtns: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    adjustBtn: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },
    adjustText: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    customRow: { flexDirection: 'row', gap: space.sm, marginTop: space.sm, alignItems: 'center' },
    input: { flex: 1, backgroundColor: 'transparent', color: colors.text, fontSize: font.body, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, minHeight: 38 },
    inputWide: { backgroundColor: 'transparent', color: colors.text, fontSize: font.body, lineHeight: leading.body, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, minHeight: 38, marginTop: 2 },
    stepBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },

    delRow: { minHeight: 44, justifyContent: 'center' },
    del: { color: colors.danger, fontSize: font.small },

    backdrop: { flex: 1, backgroundColor: '#000000AA' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: 30 },
    sheetTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.md },
  });
