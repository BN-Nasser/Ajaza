import { useState } from 'react';
import { Alert, LayoutAnimation, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, UIManager, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, radius } from '../theme/tokens.ts';
import { formatDate } from '../format.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { nextEntryDefaults } from '../engine/history.ts';
import { DateField } from '../ui/DateField.tsx';
import type { Period } from '../engine/cycle.ts';
import { Card, Chip, Label, Value, common, useAlign, useNum, EmptyState, useStyles } from '../ui/common.tsx';
import { Icon } from '../ui/Icon.tsx';

function Controls({ index, kind, tone }: { index: number; kind: Period['kind']; tone: string }) {
  const s = useStyles(makeStyles);
  const { adjust, lang } = useApp();
  const [custom, setCustom] = useState('');
  const n = parseInt(custom, 10);
  const valid = Number.isInteger(n) && n > 0;
  return (
    <View style={{ marginTop: 10, gap: 8 }}>
      <Label>{kind === 'stay' ? t(lang, 'addStayDays') : t(lang, 'changeLeaveDays')}</Label>
      <View style={common.gap}>
        {[1, 2, 5, 10].map((d) => (
          <Chip key={d} flex={1} label={`+${d}`} tone={d === 2 ? tone : undefined} onPress={() => adjust(index, d)} />
        ))}
      </View>
      <View style={common.gap}>
        <TextInput
          value={custom}
          onChangeText={(v) => setCustom(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={t(lang, 'anyNumber')}
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        <Chip label={<Icon name="minus" color={colors.text} />} onPress={() => valid && adjust(index, -n)} />
        <Chip label={<Icon name="plus" color={tone} />} tone={tone} onPress={() => valid && adjust(index, n)} />
      </View>
    </View>
  );
}

function EditPeriod({ index, p, tone }: { index: number; p: Period; tone: string }) {
  const s = useStyles(makeStyles);
  const { lang, renamePeriodAt, setPeriodDates, setLeaveType } = useApp();
  const [name, setName] = useState(p.name ?? '');
  const [start, setStart] = useState(p.start);
  const [end, setEnd] = useState(p.end ?? p.start);
  const [bad, setBad] = useState(false);
  const align = useAlign();
  const save = () => {
    renamePeriodAt(index, name);
    const ok = setPeriodDates(index, start, end);
    setBad(!ok);
  };
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      {p.kind === 'leave' ? (
        <>
          <Label>{t(lang, 'leaveTypeLbl')}</Label>
          <View style={common.gap}>
            {(['normal', 'sick', 'casual'] as const).map((k) => (
              <Chip
                key={k}
                flex={1}
                label={t(lang, k === 'normal' ? 'normalLeave' : k === 'sick' ? 'sickLeave' : 'casualLeave')}
                tone={(p.leaveType ?? 'normal') === k ? tone : undefined}
                onPress={() => setLeaveType(index, k)}
              />
            ))}
          </View>
        </>
      ) : null}
      <Label>{t(lang, 'cardName')}</Label>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t(lang, 'cardNamePh')}
        placeholderTextColor={colors.muted}
        style={[s.input, { textAlign: align.textAlign }]}
      />
      <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
      <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} />
      {bad ? <Text style={[s.err, align]}>{t(lang, 'badEntry')}</Text> : null}
      <Chip label={t(lang, 'saveReplan')} tone={tone} onPress={save} />
    </View>
  );
}

function PastSheet({ onClose }: { onClose(): void }) {
  const s = useStyles(makeStyles);
  const { data, lang, addPast } = useApp();
  const def = nextEntryDefaults(data.settings!, data.log);
  const [kind, setKind] = useState<Period['kind']>(def.kind);
  const [start, setStart] = useState(def.start);
  const [end, setEnd] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const align = useAlign();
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
        <Text style={[s.title, align]}>{t(lang, 'pastTitle')}</Text>
        <View style={[common.gap, { marginBottom: 10 }]}>
          {(['stay', 'leave'] as const).map((k) => (
            <Chip key={k} flex={1} label={t(lang, k)} tone={kind === k ? (k === 'stay' ? colors.stay : colors.leave) : undefined} onPress={() => setKind(k)} />
          ))}
        </View>
        <DateField label={t(lang, 'fromLbl')} value={start} onChange={setStart} />
        {end ? <DateField label={t(lang, 'toLbl')} value={end} onChange={setEnd} /> : null}
        <View style={[common.gap, { marginBottom: 10 }]}>
          <Chip flex={1} label={t(lang, 'stillRunning')} tone={end ? undefined : tone} onPress={() => setEnd(null)} />
          <Chip flex={1} label={t(lang, 'toLbl')} tone={end ? tone : undefined} onPress={() => setEnd(end ?? addDays(start, 14))} />
        </View>
        {bad ? <Text style={[s.err, align]}>{t(lang, 'badEntry')}</Text> : null}
        <Chip label={t(lang, 'saveReplan')} tone={tone} onPress={save} />
      </View>
    </Modal>
  );
}

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);

export function LogScreen() {
  const s = useStyles(makeStyles);
  const { plan, data, lang, current, endRunning, removeLast } = useApp();
  const n = useNum();
  const [sheet, setSheet] = useState(false);
  const align = useAlign();
  const ar = lang === 'ar';
  const arrow = ar ? 'arrowLeft' : 'arrowRight';
  const [open, setOpen] = useState<number | null>(null);
  const toggle = (i: number, expanded: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(expanded === i ? -2 : i);
  };
  if (!plan || !data.settings) {
    return (
      <ScrollView contentContainerStyle={s.body}>
        <Text style={[s.title, align]}>{t(lang, 'logTitle')}</Text>
        <EmptyState icon="list" title={t(lang, 'emptyLogTitle')} body={t(lang, 'emptyLogBody')} />
      </ScrollView>
    );
  }
  const loggedCount = data.log.length;
  const running = data.log.length > 0 && data.log[data.log.length - 1].end === undefined ? data.log.length - 1 : -1;
  // "Current" is the period that contains today, whether or not its log entry still runs.
  const expanded = open ?? current;

  return (
    <ScrollView contentContainerStyle={s.body}>
      <Text style={[s.title, align]}>{t(lang, 'logTitle')}</Text>
      {(() => {
        const ordinals: number[] = [];
        const seen = { stay: 0, leave: 0 };
        plan.periods.forEach((q) => {
          seen[q.kind] += 1;
          ordinals.push(seen[q.kind]);
        });
        return plan.periods.map((p, i) => {
        const tone = p.kind === 'stay' ? colors.stay : colors.leave;
        const displayName = p.name ?? `${t(lang, p.kind)} ${ordinals[i]}`;
        const isLogged = i < loggedCount;
        const isCurrent = i === current;
        const len = diffDays(p.start, p.end!) + 1;
        const state = isCurrent ? t(lang, 'running') : isLogged ? t(lang, 'actual') : t(lang, 'expected');
        const leaveKind = p.kind === 'leave' ? t(lang, (p.leaveType ?? 'normal') === 'sick' ? 'sickLeave' : (p.leaveType ?? 'normal') === 'casual' ? 'casualLeave' : 'normalLeave') : '';
        // Past logged periods stay folded: one quiet line that taps open into the full card.
        if (isLogged && !isCurrent && expanded !== i) {
          return (
            <Pressable key={`${p.kind}-${p.start}`} onPress={() => toggle(i, expanded)} style={({ pressed }) => [s.folded, pressed ? { opacity: 0.6 } : null]}>
              <View style={[s.dot, { backgroundColor: tone }]} />
              <Text style={s.foldedKind}>{displayName}</Text>
              <View style={s.foldedMid}>
                <Text style={s.foldedDates} numberOfLines={1}>
                  {formatDate(p.start, lang, false)}
                </Text>
                <Icon name={arrow} color={colors.muted} size={12} />
                <Text style={s.foldedDates} numberOfLines={1}>
                  {formatDate(p.end!, lang)}
                </Text>
              </View>
              <Text style={s.foldedLen}>
                {n(len)} {t(lang, 'daysUnit')}
              </Text>
              <Icon name={ar ? 'chevLeft' : 'chevRight'} color={colors.muted} size={14} />
            </Pressable>
          );
        }
        return (
          <Card
            key={`${p.kind}-${p.start}`}
            accent={tone}
            style={[
              p.kind === 'leave' ? { borderStyle: 'dashed' } : null,
              isCurrent
                ? { borderColor: tone, borderWidth: 1.5, backgroundColor: tone + '12', shadowColor: tone, shadowOpacity: 0.35, shadowRadius: 12, elevation: 4 }
                : isLogged
                  ? null
                  : { opacity: 0.65 },
            ]}
          >
            <Text
              onPress={isLogged ? () => toggle(i, expanded) : undefined}
              style={[s.tag, { color: tone }, align]}
            >
              {displayName} · {state}
              {leaveKind ? ` · ${leaveKind}` : ''}
            </Text>
            <View style={s.dateRow}>
              <Value size={17}>{formatDate(p.start, lang, false)}</Value>
              <Icon name={arrow} color={colors.muted} size={14} />
              <Value size={17}>{formatDate(p.end!, lang)}</Value>
            </View>
            <Text style={[s.sub, align]}>
              {n(len)} {t(lang, 'daysUnit')}
            </Text>
            {isLogged && expanded === i ? (
              <>
                <Controls index={i} kind={p.kind} tone={tone} />
                <EditPeriod key={`${p.start}-${p.end ?? 'open'}`} index={i} p={p} tone={tone} />
                <Text style={[s.sub, align, { marginTop: 8 }]}>{t(lang, 'shiftNote')}</Text>
                {i === running ? (
                  <View style={{ marginTop: 10 }}>
                    <Chip label={p.kind === 'stay' ? t(lang, 'endNowStay') : t(lang, 'endNowLeave')} onPress={endRunning} />
                  </View>
                ) : null}
              </>
            ) : null}
          </Card>
        );
        });
      })()}
      <Chip label={t(lang, 'addPast')} tone={colors.stay} onPress={() => setSheet(true)} />
      {data.log.length > 1 ? (
        <Text
          onPress={() =>
            Alert.alert(t(lang, 'deleteLast'), t(lang, 'confirmDelete'), [
              { text: t(lang, 'cancel'), style: 'cancel' },
              { text: t(lang, 'deleteLbl'), style: 'destructive', onPress: removeLast },
            ])
          }
          style={[s.del, align]}
        >
          {t(lang, 'deleteLast')}
        </Text>
      ) : null}
      {sheet ? <PastSheet onClose={() => setSheet(false)} /> : null}
      <View style={{ height: 10 }} />
      <Card>
        <View style={common.row}>
          <Label>{t(lang, 'leavesLeft')}</Label>
          <Value>{n(plan.leavesRemaining)}</Value>
        </View>
        <View style={common.row}>
          <Label>{t(lang, 'gained')}</Label>
          <Value color={plan.daysGained < 0 ? colors.stay : colors.leave}>{n(plan.daysGained)}</Value>
        </View>
        {plan.lastReturn ? (
          <View style={common.row}>
            <Label>{t(lang, 'lastReturn')}</Label>
            <Value>{formatDate(plan.lastReturn, lang)}</Value>
          </View>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  body: { padding: 16, paddingBottom: 100 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginBottom: 12 },
  tag: { fontSize: font.label, fontWeight: '700', marginBottom: 6 },
  sub: { color: colors.muted, fontSize: font.label, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: '#000000AA' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30, borderColor: colors.border, borderWidth: 1 },
  err: { color: colors.danger, marginBottom: 8 },
  del: { color: colors.danger, textAlign: 'center', marginTop: 12, fontSize: font.body },
  empty: { color: colors.muted, padding: 24, fontSize: font.value },
  folded: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.sm, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 10 },
  dot: { width: 8, height: 8, borderRadius: radius.xs },
  foldedKind: { color: colors.muted, fontSize: font.small, fontWeight: '700' },
  foldedDates: { color: colors.text, fontSize: font.label },
  foldedMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foldedLen: { color: colors.muted, fontSize: font.small },
  input: { flex: 2, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderHi, paddingHorizontal: 12, paddingVertical: 9 },
});
