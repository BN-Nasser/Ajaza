import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, leading, space } from '../theme/tokens.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Note, SectionMark } from '../ui/system.tsx';
import { formatDate } from '../format.ts';
import { diffDays } from '../engine/dates.ts';
import { previewRebuild, type RebuildFail } from '../engine/rebuild.ts';
import type { Kind } from '../engine/cycle.ts';

/**
 * Re-deriving the chain from the lengths he knows.
 *
 * The list is the input: one length per period, oldest first, and every date follows from the
 * service's first day. He can add periods at the front, because the app's log can be missing
 * periods that really happened, and he can drop one that never did.
 *
 * Nothing is written until he has seen both chains side by side.
 */
export function RebuildSheet({ onClose }: { onClose(): void }) {
  const s = useStyles(makeStyles);
  const { data, lang, applyRebuild } = useApp();
  const a = useAlign();
  const n = useNum();
  const st = data.settings!;
  const log = data.log;
  const [firstKind, setFirstKind] = useState<Kind>(log[0]?.kind ?? 'stay');
  const [rows, setRows] = useState(() =>
    log.map((p) => ({
      length: String(p.end ? diffDays(p.start, p.end) + 1 : 0),
      name: p.name ?? '',
    })),
  );
  const [stage, setStage] = useState<'edit' | 'preview'>('edit');
  const [bad, setBad] = useState<RebuildFail | null>(null);

  const lengths = rows.map((r) => Number(r.length));
  const preview = previewRebuild(st, log, lengths, firstKind);

  const setLen = (i: number, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, length: v.replace(/[^\d]/g, '') } : r)));
  const setName = (i: number, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, name: v } : r)));
  const drop = (i: number) => setRows(rows.filter((_, j) => j !== i));
  const addEnd = () => setRows([...rows, { length: '15', name: '' }]);
  const addFront = () => setRows([{ length: '15', name: '' }, ...rows]);

  const goPreview = () => {
    if (!preview.ok) {
      setBad(preview.reason);
      return;
    }
    setBad(null);
    setStage('preview');
  };

  const apply = () => {
    if (!preview.ok) return;
    const names = rows.map((r) => r.name.trim() || undefined);
    if (applyRebuild(lengths, firstKind, names)) onClose();
  };

  const reason = (r: RebuildFail) =>
    r === 'before-start'
      ? t(lang, 'rebuildRefuseBeforeStart')
      : r === 'overlap'
        ? t(lang, 'rebuildRefuseOverlap')
        : r === 'gap'
          ? t(lang, 'rebuildRefuseGap')
          : r === 'lengths'
            ? t(lang, 'rebuildRefuseLengths')
            : t(lang, 'rebuildRefuseOther');

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[s.sheetTitle, a]}>{t(lang, 'rebuildTitle')}</Text>

          {stage === 'edit' ? (
            <>
              <Note>{t(lang, 'rebuildHint')}</Note>
              <Text style={[s.firstLbl, a]}>{`${t(lang, 'rebuildFirst')} · ${formatDate(st.startDate, lang)}`}</Text>
              <View style={s.kindRow}>
                {(['stay', 'leave'] as const).map((k) => (
                  <Pressable
                    key={k}
                    onPress={() => setFirstKind(k)}
                    style={[s.kindChip, firstKind === k ? { borderColor: colors.text } : null]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: firstKind === k }}
                  >
                    <View style={[s.kindDot, { backgroundColor: k === 'stay' ? colors.stay : colors.leave }]} />
                    <Text style={[s.kindText, firstKind === k ? { color: colors.text } : null]}>{t(lang, k)}</Text>
                  </Pressable>
                ))}
              </View>

              {rows.map((r, i) => {
                const kind: Kind = (i % 2 === 0 ? firstKind : firstKind === 'stay' ? 'leave' : 'stay') as Kind;
                return (
                  <View key={i} style={s.row}>
                    <View style={[s.rowDot, { backgroundColor: kind === 'stay' ? colors.stay : colors.leave }]} />
                    <Text style={s.rowKind}>{t(lang, kind)}</Text>
                    <TextInput
                      value={r.length}
                      onChangeText={(v) => setLen(i, v)}
                      keyboardType="number-pad"
                      maxLength={3}
                      style={[s.lenInput, a]}
                      placeholderTextColor={colors.muted}
                    />
                    <Text style={s.unit}>{t(lang, 'daysUnit')}</Text>
                    <TextInput
                      value={r.name}
                      onChangeText={(v) => setName(i, v)}
                      placeholder={t(lang, 'rebuildNamePh')}
                      placeholderTextColor={colors.muted}
                      style={[s.nameInput, a]}
                      maxLength={40}
                    />
                    <Pressable onPress={() => drop(i)} style={s.rowDel} accessibilityRole="button" accessibilityLabel={t(lang, 'deleteLbl')}>
                      <Text style={s.rowDelText}>−</Text>
                    </Pressable>
                  </View>
                );
              })}

              <View style={s.addRow}>
                <Pressable onPress={addFront} style={s.addBtn}>
                  <Text style={s.addText}>{t(lang, 'rebuildAddFront')}</Text>
                </Pressable>
                <Pressable onPress={addEnd} style={s.addBtn}>
                  <Text style={s.addText}>{t(lang, 'rebuildAddEnd')}</Text>
                </Pressable>
              </View>

              {bad ? <Note tone={colors.danger}>{reason(bad)}</Note> : null}
              <Action label={t(lang, 'rebuildPreview')} onPress={goPreview} icon="chevRight" strong />
            </>
          ) : null}

          {stage === 'preview' && preview.ok ? (
            <>
              <Note>{t(lang, 'rebuildPreviewHint')}</Note>
              <SectionMark>{t(lang, 'rebuildNewLbl')}</SectionMark>
              {preview.rows.map((r, i) => {
                const name = rows[i].name.trim();
                return (
                  <View key={i} style={s.pRow}>
                    <View style={[s.rowDot, { backgroundColor: r.kind === 'stay' ? colors.stay : colors.leave }]} />
                    <Text style={s.pKind}>{t(lang, r.kind)}</Text>
                    <Text style={s.pDates}>{`${formatDate(r.start, lang, false)} ${'\u2190'} ${formatDate(r.end, lang, false)}`}</Text>
                    <Text style={s.pLen}>{n(r.length)}</Text>
                    {name ? <Text style={s.pName}>{name}</Text> : null}
                  </View>
                );
              })}

              {preview.replaced.length ? (
                <>
                  <SectionMark>{t(lang, 'rebuildGoneLbl')}</SectionMark>
                  {preview.replaced.map((o, i) => (
                    <View key={i} style={s.pRow}>
                      <View style={[s.rowDot, { backgroundColor: colors.muted }]} />
                      <Text style={s.pKind}>{t(lang, o.kind)}</Text>
                      <Text style={s.pDates}>{`${formatDate(o.start, lang, false)} ${'\u2190'} ${formatDate(o.end ?? o.start, lang, false)}`}</Text>
                      <Text style={s.pLen}>{n(o.length)}</Text>
                      {o.name ? <Text style={s.pName}>{o.name}</Text> : null}
                    </View>
                  ))}
                </>
              ) : null}

              <Note>{t(lang, 'rebuildUndoNote')}</Note>
              <Action label={t(lang, 'rebuildApply')} onPress={apply} icon="check" strong />
              <Action label={t(lang, 'cancel')} onPress={() => setStage('edit')} />
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: '#000000AA' },
    sheet: { backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderHi, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xl, maxHeight: '86%' },
    sheetTitle: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.sm },
    firstLbl: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.md },
    kindRow: { flexDirection: 'row', gap: space.sm, marginTop: space.sm, marginBottom: space.md },
    kindChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 6 },
    kindDot: { width: 8, height: 8, borderRadius: 4 },
    kindText: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowDot: { width: 6, height: 6, borderRadius: 3 },
    rowKind: { color: colors.textDim, fontSize: font.tiny, lineHeight: leading.tiny, width: 34 },
    lenInput: { color: colors.text, fontSize: font.small, lineHeight: leading.small, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 4, minWidth: 44, textAlign: 'center' },
    unit: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    nameInput: { flex: 1, color: colors.textDim, fontSize: font.tiny, lineHeight: leading.tiny, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 4 },
    rowDel: { width: 24, alignItems: 'center' },
    rowDelText: { color: colors.muted, fontSize: font.label, lineHeight: leading.label },
    addRow: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
    addBtn: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
    addText: { color: colors.textDim, fontSize: font.tiny, lineHeight: leading.tiny },
    pRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, flexWrap: 'wrap' },
    pKind: { color: colors.textDim, fontSize: font.tiny, lineHeight: leading.tiny, width: 34 },
    pDates: { color: colors.text, fontSize: font.tiny, lineHeight: leading.tiny, flex: 1 },
    pLen: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, width: 26, textAlign: 'center' },
    pName: { width: '100%', color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, paddingStart: 14 },
  });
