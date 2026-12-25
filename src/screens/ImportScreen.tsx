import { useMemo, useState, type ReactNode } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { formatDate } from '../format.ts';
import { diffDays } from '../engine/dates.ts';
import { chainIssues, chainTotals, type ChainIssue } from '../engine/travel.ts';
import { lineFor, parseHistory, type ParsedLine } from '../import/parse.ts';
import { HIS_HISTORY_TEXT, HIS_PERIODS, HIS_SERVICE_END, HIS_SERVICE_START } from '../import/history.ts';
import { DateField } from '../ui/DateField.tsx';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Entry, Note, Page, Rule, SectionMark, tabular } from '../ui/system.tsx';

/**
 * His history, pasted once and confirmed once. The box opens holding what he dictated, the strip
 * under it shows the chain as it was read, every period can be fixed by tapping it, and a break
 * in the chain is shown rather than refused. Nothing is written to the record until تأكيد.
 */
export function ImportScreen({ visible, onClose, initialText = HIS_HISTORY_TEXT }: { visible: boolean; onClose(): void; initialText?: string }) {
  const s = useStyles(makeStyles);
  const a = useAlign();
  const n = useNum();
  const { lang, data, replaceAll } = useApp();
  const [text, setText] = useState(initialText);
  const [open, setOpen] = useState<number | null>(null);
  // His own names for the periods he already told us about, keyed by the line they sit on.
  const [names, setNames] = useState<Record<number, string>>(() => {
    const seed: Record<number, string> = {};
    HIS_PERIODS.forEach((p, i) => {
      if (p.name) seed[i + 1] = p.name;
    });
    return seed;
  });

  const parsed = useMemo(() => parseHistory(text, { startYear: 2026 }), [text]);
  const rows = parsed.lines.filter((l): l is ParsedLine & { kind: 'stay' | 'leave'; start: string; end: string } => !!(l.kind && l.start && l.end));
  const issues = chainIssues(rows.map((r) => ({ kind: r.kind, start: r.start, end: r.end })));
  const totals = chainTotals(rows.map((r) => ({ kind: r.kind, start: r.start, end: r.end })));
  const bad = parsed.lines.filter((l) => l.error);
  // The default name each row would get, so the field can show it as its placeholder.
  const ordinals: number[] = [];
  const seenKind = { stay: 0, leave: 0 };
  for (const r of rows) {
    seenKind[r.kind] += 1;
    ordinals.push(seenKind[r.kind]);
  }
  const nameFor = (i: number) => (names[rows[i].line] ?? '').trim() || `${t(lang, rows[i].kind)} ${n(ordinals[i])}`;
  const canApply = parsed.understood && rows.length > 0;

  const issuesAt = (index: number) => issues.filter((x) => x.at === index);

  const say = (issue: ChainIssue) => {
    if (issue.kind === 'gap') return `${n(issue.days ?? 0)} ${t(lang, 'daysUnit')} ${t(lang, 'importGap')}`;
    if (issue.kind === 'overlap') return `${n(issue.days ?? 0)} ${t(lang, 'daysUnit')} ${t(lang, 'importOverlap')}`;
    if (issue.kind === 'travel') return `${t(lang, 'importTravelAt')} ${formatDate(issue.expected ?? '', lang)}`;
    if (issue.kind === 'same') return t(lang, 'importSameKind');
    return t(lang, 'importBackwards');
  };

  /** A date fixed in the preview rewrites its own line, so the text stays the one source of truth. */
  const fix = (row: ParsedLine, field: 'start' | 'end', day: string) => {
    if (!row.kind || !row.start || !row.end) return;
    const all = text.split('\n');
    const start = field === 'start' ? day : row.start;
    const end = field === 'end' ? day : row.end;
    all[row.line - 1] = lineFor(row.kind, start, end);
    setText(all.join('\n'));
  };

  const apply = () => {
    if (!data.settings || !parsed.understood || rows.length === 0) return;
    replaceAll({
      ...data,
      settings: { ...data.settings, startDate: HIS_SERVICE_START, endDate: HIS_SERVICE_END },
      log: rows.map((r) => {
        const typed = (names[r.line] ?? '').trim();
        return { kind: r.kind, start: r.start, end: r.end, ...(typed ? { name: typed, nameFixed: true } : {}) };
      }),
    });
    onClose();
  };

  const strip: ReactNode[] = [];
  rows.forEach((r, i) => {
    if (issuesAt(i).length) strip.push(<View key={`b${i}`} style={s.break}><View style={s.breakBar} /></View>);
    strip.push(
      <View
        key={`s${i}`}
        style={[s.seg, { backgroundColor: r.kind === 'stay' ? colors.stay : colors.leave }, issuesAt(i).length ? { opacity: 0.4 } : null]}
      />,
    );
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <Page>
          <Text style={[s.title, a]}>{t(lang, 'importHead')}</Text>
          <Note>{t(lang, 'importHint')}</Note>

          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            textAlignVertical="top"
            accessibilityLabel={t(lang, 'importLbl')}
            style={[s.box, a, tabular]}
          />

          <SectionMark>{t(lang, 'importPreview')}</SectionMark>
          {rows.length ? (
            <>
              <View style={s.strip}>{strip}</View>
              <Text style={[s.totals, a, tabular]}>
                {`${n(totals.periods)} ${t(lang, 'periodWord')} · ${n(totals.stayDays)} ${t(lang, 'daysUnit')} ${t(lang, 'stay')} · ${n(totals.leaveDays)} ${t(lang, 'daysUnit')} ${t(lang, 'leave')}`}
              </Text>
            </>
          ) : (
            <Note tone={colors.muted}>{t(lang, 'importNothing')}</Note>
          )}
          <Note tone={colors.muted}>
            {`${t(lang, 'importFrameFrom')} ${formatDate(HIS_SERVICE_START, lang)} ${t(lang, 'importFrameTo')} ${formatDate(HIS_SERVICE_END, lang)}`}
          </Note>

          {rows.map((r, i) => {
            const here = issuesAt(i);
            const days = diffDays(r.start, r.end) + 1;
            return (
              <View key={`${r.line}`}>
                <Entry
                  label={nameFor(i)}
                  sub={`${formatDate(r.start, lang, false)} – ${formatDate(r.end, lang)}`}
                  value={`${n(days)} ${t(lang, 'daysUnit')}`}
                  tone={r.kind === 'leave' ? colors.leave : colors.text}
                  chevron
                  onPress={() => setOpen(open === i ? null : i)}
                />
                {open === i ? (
                  <View style={s.fix}>
                    <Text style={[s.fieldLabel, a]}>{t(lang, 'cardName')}</Text>
                    <TextInput
                      value={names[r.line] ?? ''}
                      onChangeText={(v) => setNames((prev) => ({ ...prev, [r.line]: v }))}
                      placeholder={`${t(lang, rows[i].kind)} ${n(ordinals[i])}`}
                      placeholderTextColor={colors.muted}
                      accessibilityLabel={`${t(lang, 'cardName')} ${nameFor(i)}`}
                      style={[s.nameInput, a]}
                    />
                    <DateField label={t(lang, 'importStartLbl')} value={r.start} onChange={(d) => fix(r, 'start', d)} />
                    <DateField label={t(lang, 'importEndLbl')} value={r.end} onChange={(d) => fix(r, 'end', d)} />
                  </View>
                ) : null}
                {here.map((iss) => (
                  <Note key={iss.kind} tone={colors.danger}>
                    {say(iss)}
                  </Note>
                ))}
              </View>
            );
          })}

          {bad.length ? (
            <>
              <SectionMark>{t(lang, 'importErrors')}</SectionMark>
              {bad.map((l) => (
                <View key={`e${l.line}`} style={s.err}>
                  <Note tone={colors.danger}>{`${n(l.line)} · ${l.error}`}</Note>
                  <Text style={[s.raw, a]}>{l.raw}</Text>
                </View>
              ))}
            </>
          ) : null}

          <Rule style={{ marginTop: space.lg }} />
          <Action
            label={t(lang, 'importConfirm')}
            icon="check"
            strong
            tone={canApply ? undefined : colors.muted}
            onPress={canApply ? apply : undefined}
          />
          <Action label={t(lang, 'cancel')} onPress={onClose} />
          {parsed.understood ? null : <Note tone={colors.muted}>{t(lang, 'importNeedFix')}</Note>}
        </Page>
      </View>
    </Modal>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.sm },
    box: {
      marginTop: space.md,
      minHeight: 208,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
      color: colors.text,
      fontSize: font.body,
      lineHeight: leading.body,
    },
    strip: { flexDirection: 'row', alignItems: 'center', height: 30, marginTop: space.sm, gap: 3 },
    seg: { flex: 1, height: 22, borderRadius: 2 },
    break: { width: 14, alignItems: 'center', justifyContent: 'center' },
    breakBar: { width: 2, height: 30, backgroundColor: colors.danger },
    totals: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm, marginBottom: space.md },
    fix: { paddingBottom: space.sm },
    fieldLabel: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },
    nameInput: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '600', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, minHeight: 44 },
    err: { marginTop: space.sm },
    raw: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: 2 },
  });
