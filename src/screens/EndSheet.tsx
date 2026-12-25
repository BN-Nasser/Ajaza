import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, space } from '../theme/tokens.ts';
import { formatDate } from '../format.ts';
import { effectiveEnd, resolveEndEdit } from '../engine/history.ts';
import { buildPlan } from '../engine/cycle.ts';
import { DateField } from '../ui/DateField.tsx';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Note, Page, SectionMark, tabular } from '../ui/system.tsx';

/**
 * Ending a period on any day he picks, past or ahead. The day he chooses is the period's last
 * day, inclusive, so a leave that ends on the day he travels back is a leave to that day and the
 * stay begins the next morning. Before anything is written, the sheet says in plain words what
 * moves: the day the next period starts and how many periods shift with it.
 */
export function EndSheet({ index, visible, onClose, initialDay = null }: { index: number; visible: boolean; onClose(): void; initialDay?: string | null }) {
  const { data, lang, replaceAll } = useApp();
  const s = useStyles(makeS);
  const a = useAlign();
  const n = useNum();
  const [picked, setPicked] = useState<string | null>(initialDay);

  const settings = data.settings;
  const p = data.log[index];
  if (!settings || !p) return null;

  const current = p.end ?? effectiveEnd(settings, p);
  const day = picked ?? current;
  const result = resolveEndEdit(settings, data.log, index, day);
  // The period after this one, logged or still projected, so the line always says where it lands.
  const next = result.ok ? buildPlan(settings, result.log).periods[index + 1] : undefined;
  const moved = result.ok ? result.note.moved : { count: 0, days: 0 };
  const kindWord = t(lang, p.kind);

  const apply = () => {
    if (!result.ok) return;
    replaceAll({ ...data, log: result.log });
    setPicked(null);
    onClose();
  };

  const movedLine = () => {
    if (!result.ok || moved.days === 0) return null;
    const count = moved.count;
    const noun = lang === 'ar' ? t(lang, count >= 2 && count <= 10 ? 'periodsWord' : 'periodWord') : t(lang, count === 1 ? 'periodWord' : 'periodsWord');
    return `${n(count)} ${noun} ${t(lang, 'endPreviewMoves')} ${n(Math.abs(moved.days))} ${t(lang, 'daysPlural')}`;
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <Page>
          <Text style={[s.title, a]}>{t(lang, 'endSheetHead')}</Text>
          <Note>{`${p.name ?? kindWord} · ${formatDate(p.start, lang, false)} ${lang === 'ar' ? '\u2190' : '\u2192'} ${p.end ? formatDate(p.end, lang, false) : t(lang, 'running')}`}</Note>
          <Note>{t(lang, 'endSheetHint')}</Note>

          <View style={s.field}>
            <DateField label={t(lang, 'endsOn2')} value={day} onChange={(d) => setPicked(d)} />
          </View>

          <SectionMark>{t(lang, 'endLastDay')}</SectionMark>
          <Text style={[s.big, a, tabular]}>{formatDate(day, lang)}</Text>
          {result.ok ? (
            <>
              {next ? (
                <Note>{`${next.name ?? t(lang, next.kind)} ${t(lang, 'endPreviewNext')} ${formatDate(next.start, lang)}`}</Note>
              ) : null}
              {movedLine() ? <Note tone={colors.textDim}>{movedLine()}</Note> : <Note tone={colors.muted}>{t(lang, 'endNoChange')}</Note>}
              {result.note.clampedTo ? <Note tone={colors.stay}>{`${t(lang, 'endNoRange')} ${formatDate(result.note.clampedTo, lang)}`}</Note> : null}
            </>
          ) : (
            <Note tone={colors.danger}>{t(lang, 'endNoRange')}</Note>
          )}

          <View style={s.actions}>
            <Action label={t(lang, 'endApply')} icon="check" strong tone={result.ok ? undefined : colors.muted} onPress={result.ok ? apply : undefined} />
            <Action label={t(lang, 'cancel')} onPress={onClose} />
          </View>
        </Page>
      </View>
    </Modal>
  );
}

const makeS = () =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.sm },
    field: { marginTop: space.md },
    big: { color: colors.text, fontSize: font.number, lineHeight: leading.number, fontWeight: '800', marginBottom: space.sm },
    actions: { marginTop: space.xl },
  });
