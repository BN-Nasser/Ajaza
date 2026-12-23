import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { todayISO } from '../format.ts';
import { validateSettings } from '../data/validate.ts';
import { exportBackup, parseBackup } from '../data/backup.ts';
import type { Settings } from '../data/types.ts';
import { Card, Chip, EmptyState, Label, Value, common, useAlign, useNum, useStyles } from '../ui/common.tsx';
import { DateField, NumberStepper } from '../ui/DateField.tsx';
import { VERSION_NAME } from '../version.ts';
import { Icon } from '../ui/Icon.tsx';
import { UpdateScreen } from './UpdateScreen.tsx';
import { planSummary } from '../share/summary.ts';
import { planIcs } from '../share/ics.ts';
import { shareTextFile } from '../share/files.ts';
import { ensurePermission } from '../notify/schedule.ts';

export function SettingsScreen() {
  const s = useStyles(makeStyles);
  const app = useApp();
  const { lang, updater: up, numerals, appearance } = app;
  const align = useAlign();
  const n = useNum();
  const [draft, setDraft] = useState<Settings>(
    app.data.settings ?? { startDate: todayISO(), endDate: addDays(todayISO(), 365), stayDays: 15, leaveDays: 15 },
  );
  const [msg, setMsg] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (app.data.settings) setDraft(app.data.settings);
  }, [app.data.settings]);

  const errors = validateSettings(draft);
  // Nothing on this screen needs a save tap: a field that is valid is applied as soon as it changes.
  const apply = (patch: Partial<Settings>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const bad = validateSettings(next);
    setMsg(bad.length ? t(lang, 'invalidDates') : '');
    if (!bad.length) app.saveSettings(next);
  };

  const toggleNotify = async () => {
    if (app.data.notify) {
      app.setNotify(false);
      setDenied(false);
      return;
    }
    const ok = await ensurePermission();
    setDenied(!ok);
    if (ok) app.setNotify(true);
  };

  const sharePlan = async () => {
    if (!app.plan || !app.data.settings) return;
    const text = planSummary(app.data, app.plan, todayISO(), lang);
    await Share.share({ message: text }).catch(() => {});
  };

  const exportCalendar = async () => {
    if (!app.plan) return;
    try {
      await shareTextFile('ajaza.ics', planIcs(app.data, app.plan, lang, todayISO()), 'text/calendar', t(lang, 'exportCal'));
    } catch {
      setMsg(t(lang, 'updateErr'));
    }
  };

  const saveBackupFile = async () => {
    try {
      await shareTextFile('ajaza-backup.json', exportBackup(app.data), 'application/json', t(lang, 'backupFile'));
      app.touchBackup();
    } catch {
      setMsg(t(lang, 'updateErr'));
    }
  };

  const applyRestore = (text: string) => {
    const r = parseBackup(text);
    if (!r.ok) return setMsg(t(lang, 'restoreFail'));
    Alert.alert(t(lang, 'restore'), t(lang, 'restoreConfirm'), [
      { text: t(lang, 'cancel'), style: 'cancel' },
      {
        text: t(lang, 'restore'),
        style: 'destructive',
        onPress: () => {
          app.replaceAll(r.data);
          setMsg(t(lang, 'restoreOk'));
        },
      },
    ]);
  };

  const restoreFromFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true }).catch(() => null);
    if (!picked || picked.canceled || !picked.assets?.length) return;
    try {
      const text = await FS.readAsStringAsync(picked.assets[0].uri);
      const r = parseBackup(text);
      if (!r.ok) return setMsg(t(lang, 'restoreFailFile'));
      applyRestore(text);
    } catch {
      setMsg(t(lang, 'restoreFailFile'));
    }
  };

  const backupAge = app.data.backupAt ? diffDays(app.data.backupAt, todayISO()) : null;

  if (advanced) {
    return (
      <ScrollView contentContainerStyle={s.body}>
        <Pressable onPress={() => setAdvanced(false)} style={s.back} hitSlop={8}>
          <Icon name={lang === 'ar' ? 'chevRight' : 'chevLeft'} color={colors.leave} size={18} />
          <Text style={s.backText}>{t(lang, 'settings')}</Text>
        </Pressable>
        <Text style={[s.title, align]}>{t(lang, 'advancedLbl')}</Text>
        <Text style={[s.hint, align]}>{t(lang, 'advancedHint')}</Text>

        <Card>
          <Label>{t(lang, 'numerals')}</Label>
          <View style={common.gap}>
            <Chip flex={1} label={t(lang, 'numeralsLatin')} tone={numerals === 'latin' ? colors.leave : undefined} onPress={() => app.setNumerals('latin')} />
            <Chip flex={1} label={t(lang, 'numeralsArabic')} tone={numerals === 'arabic' ? colors.leave : undefined} onPress={() => app.setNumerals('arabic')} />
          </View>
        </Card>

        <Card>
          <Label>{t(lang, 'language')}</Label>
          <View style={common.row}>
            <Value>{lang === 'ar' ? 'العربية' : 'English'}</Value>
            <Chip label={lang === 'ar' ? 'English' : 'العربية'} onPress={() => app.setLang(lang === 'ar' ? 'en' : 'ar')} />
          </View>
        </Card>

        <Card>
          <View style={common.row}>
            <Label>{t(lang, 'weeklyPing')}</Label>
            <Chip
              label={t(lang, app.data.weeklyPing ? 'offLbl' : 'onLbl')}
              tone={app.data.weeklyPing ? colors.leave : undefined}
              onPress={() => app.setWeekly(!app.data.weeklyPing)}
            />
          </View>
        </Card>

        <Card>
          <Label>{t(lang, 'sharePlan')}</Label>
          <View style={common.gap}>
            <Chip
              flex={1}
              label={<View style={common.gap}><Icon name="share" color={colors.text} size={18} /><Text style={s.chipLbl}>{t(lang, 'sharePlan')}</Text></View>}
              onPress={() => void sharePlan()}
            />
            <Chip
              flex={1}
              label={<View style={common.gap}><Icon name="calendar" color={colors.text} size={18} /><Text style={s.chipLbl}>{t(lang, 'exportCal')}</Text></View>}
              onPress={() => void exportCalendar()}
            />
          </View>
        </Card>

        <Card>
          <Label>{t(lang, 'restore')}</Label>
          <Text style={[s.hint, align, { marginBottom: space.sm }]}>{t(lang, 'restoreHintFile')}</Text>
          <Chip
            label={<View style={common.gap}><Icon name="refresh" color={colors.text} size={18} /><Text style={s.chipLbl}>{t(lang, 'restoreFile')}</Text></View>}
            onPress={() => void restoreFromFile()}
          />
        </Card>

        {msg ? <Text style={[s.msg, align]}>{msg}</Text> : null}
        <View style={{ height: space.xxl }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.body}>
      <Text style={[s.title, align]}>{t(lang, 'settings')}</Text>

      <Card>
        <DateField label={t(lang, 'serviceStart')} value={draft.startDate} onChange={(v) => apply({ startDate: v })} />
        <DateField label={t(lang, 'serviceEnd')} value={draft.endDate} onChange={(v) => apply({ endDate: v })} />
      </Card>

      <Card>
        <NumberStepper label={t(lang, 'stayDays')} value={draft.stayDays} onChange={(v) => apply({ stayDays: v })} />
        <NumberStepper label={t(lang, 'leaveDays')} value={draft.leaveDays} onChange={(v) => apply({ leaveDays: v })} />
      </Card>

      <Card>
        <Label>{t(lang, 'defaultKindLbl')}</Label>
        <View style={common.gap}>
          {(['stay', 'leave'] as const).map((k) => {
            const on = (draft.defaultKind ?? 'stay') === k;
            const kt = k === 'stay' ? colors.stay : colors.leave;
            return (
              <Chip
                key={k}
                flex={1}
                label={t(lang, k)}
                tone={on ? kt : undefined}
                onPress={() => apply({ defaultKind: k })}
              />
            );
          })}
        </View>
        <Text style={[s.hint, align, { marginTop: space.sm }]}>{t(lang, 'defaultKindHint')}</Text>
      </Card>

      <Card>
        <Label>{t(lang, 'appearanceLbl')}</Label>
        <Text style={[s.hint, align, { marginBottom: space.xs }]}>{t(lang, 'modeLbl')}</Text>
        <View style={common.gap}>
          {(['dark', 'light'] as const).map((m) => (
            <Chip
              key={m}
              flex={1}
              label={t(lang, m === 'dark' ? 'darkLbl' : 'lightLbl')}
              tone={appearance.mode === m ? colors.leave : undefined}
              onPress={() => app.setMode(m)}
            />
          ))}
        </View>
        <Text style={[s.hint, align, { marginTop: space.md, marginBottom: space.xs }]}>{t(lang, 'accentLbl')}</Text>
        <View style={common.gap}>
          {(['amber', 'teal', 'brass', 'blue'] as const).map((a) => {
            const hex = { amber: '#F0A63C', teal: '#58C8B0', brass: '#C8A15A', blue: '#7AA7E8' }[a];
            const on = appearance.accent === a;
            return (
              <Pressable
                key={a}
                onPress={() => app.setAccent(a)}
                accessibilityLabel={t(lang, ('accent' + a.charAt(0).toUpperCase() + a.slice(1)) as 'accentAmber')}
                style={[s.swatch, { backgroundColor: hex }, on ? { borderColor: colors.text, borderWidth: 2 } : null]}
              />
            );
          })}
        </View>
        <Text style={[s.hint, align, { marginTop: space.md, marginBottom: space.xs }]}>{t(lang, 'textSizeLbl')}</Text>
        <View style={common.gap}>
          {(['s', 'm', 'l'] as const).map((k) => (
            <Chip
              key={k}
              flex={1}
              label={t(lang, k === 's' ? 'sizeS' : k === 'm' ? 'sizeM' : 'sizeL')}
              tone={appearance.scale === k ? colors.leave : undefined}
              onPress={() => app.setScale(k)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <View style={common.row}>
          <Label>{t(lang, 'notifications')}</Label>
          <View style={common.gap}>
            {([true, false] as const).map((on) => (
              <Chip
                key={String(on)}
                label={t(lang, on ? 'onLbl' : 'offLbl')}
                tone={app.data.notify === on ? colors.leave : undefined}
                onPress={() => {
                  if (app.data.notify !== on) void toggleNotify();
                }}
              />
            ))}
          </View>
        </View>
        {denied ? <Text style={[s.nudge, align]}>{t(lang, 'notifyPerm')}</Text> : null}
      </Card>

      <Card>
        <View style={common.row}>
          <Label>{t(lang, 'backup')}</Label>
          <Text style={s.ver}>
            {t(lang, 'lastBackup')}: {app.data.backupAt ? `${n(backupAge ?? 0)} ${t(lang, 'daysUnit')}` : t(lang, 'neverBacked')}
          </Text>
        </View>
        {backupAge === null || backupAge > 30 ? <Text style={[s.nudge, align]}>{t(lang, 'backupNudge')}</Text> : null}
        <View style={[common.gap, { marginTop: space.sm }]}>
          <Chip
            flex={1}
            tone={colors.leave}
            label={<View style={common.gap}><Icon name="file" color={colors.leave} size={18} /><Text style={[s.chipLbl, { color: colors.leave }]}>{t(lang, 'backupFile')}</Text></View>}
            onPress={() => void saveBackupFile()}
          />
        </View>
      </Card>

      <Card>
        <View style={common.row}>
          <Label>{t(lang, 'updatesTitle')}</Label>
          <Text style={s.ver}>{t(lang, 'versionLbl')} {VERSION_NAME}</Text>
        </View>
        <Text style={[s.msg, align, { marginBottom: space.sm }]}>
          {up.state === 'checking' ? t(lang, 'checking')
            : up.state === 'uptodate' ? t(lang, 'upToDate')
            : up.state === 'error' ? t(lang, up.reason === 'checksum' || up.reason === 'size' ? 'badFile' : up.reason === 'noChecksum' ? 'noChecksum' : 'updateErr')
            : up.state === 'verifying' ? t(lang, 'verifying')
            : up.state === 'downloading' ? `${t(lang, 'downloading')} ${Math.round(up.progress * 100)}%`
            : up.state === 'installing' ? t(lang, 'opening')
            : up.state === 'needPermission' ? t(lang, 'needPermMsg')
            : up.state === 'available' && up.info ? `${t(lang, 'newVersion')} ${up.info.versionName}${up.info.notes ? ' · ' + up.info.notes : ''}`
            : ' '}
        </Text>
        <View style={common.gap}>
          <Chip
            flex={1}
            tone={up.state === 'available' || up.state === 'otaAvailable' ? colors.leave : undefined}
            label={<View style={common.gap}><Icon name="download" color={up.state === 'available' || up.state === 'otaAvailable' ? colors.leave : colors.text} size={18} /><Text style={[s.chipLbl, up.state === 'available' || up.state === 'otaAvailable' ? { color: colors.leave } : null]}>{t(lang, 'openUpdatesLbl')}</Text></View>}
            onPress={() => setShowUpdates(true)}
          />
        </View>
      </Card>

      <Pressable onPress={() => setAdvanced(true)} style={({ pressed }) => [s.advRow, pressed ? { opacity: 0.6 } : null]}>
        <View style={common.gap}>
          <Icon name="settings" color={colors.muted} size={17} />
          <Text style={s.advText}>{t(lang, 'advancedLbl')}</Text>
        </View>
        <Icon name={lang === 'ar' ? 'chevLeft' : 'chevRight'} color={colors.muted} size={16} />
      </Pressable>

      {msg ? <Text style={[s.msg, align]}>{msg}</Text> : null}
      <UpdateScreen visible={showUpdates} onClose={() => setShowUpdates(false)} />
      <View style={{ height: space.xxl }} />
    </ScrollView>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  body: { padding: space.lg, paddingBottom: 100 },
  title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', marginBottom: space.md },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
  ver: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
  chipLbl: { color: colors.text, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  msg: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, marginTop: space.sm },
  nudge: { color: colors.stay, fontSize: font.small, lineHeight: leading.small, marginTop: space.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm, minHeight: geo.touch },
  backText: { color: colors.leave, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
  advRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    minHeight: geo.touch,
    marginTop: space.xs,
  },
  advText: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body, fontWeight: '600' },
  swatch: { width: 34, height: 34, borderRadius: radius.pill, borderColor: colors.borderHi, borderWidth: 1 },
});
