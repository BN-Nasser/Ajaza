import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import { useApp } from '../state/AppContext.tsx';
import { orderForList } from '../quotes/pool.ts';
import { t, type StringKey } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { accentChoices, ACCENTS, overrideFor, seriesFor, type Accent, type PaletteName, type Shape } from '../theme/appearance.ts';
import { RING_COLOURS } from '../theme/ringPalette.ts';
import { inks } from '../theme/palettes.ts';
import { font, geo, leading, radius, space } from '../theme/tokens.ts';
import { addDays, diffDays } from '../engine/dates.ts';
import { todayISO } from '../format.ts';
import { validateSettings } from '../data/validate.ts';
import { exportBackup, parseBackup } from '../data/backup.ts';
import type { Settings } from '../data/types.ts';
import { useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Action, Entry, Note, Page, SectionMark, Segmented } from '../ui/system.tsx';
import { SHAPES, ServiceShape } from '../ui/shapes.tsx';
import { DateField, NumberStepper } from '../ui/DateField.tsx';
import { VERSION_NAME } from '../version.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { UpdateScreen } from './UpdateScreen.tsx';
import { planSummary } from '../share/summary.ts';
import { planIcs } from '../share/ics.ts';
import { shareTextFile } from '../share/files.ts';
import { ensurePermission } from '../notify/schedule.ts';
import { NativeCheck } from '../ui/NativeCheck.tsx';

type TabId = 'service' | 'look' | 'phrases' | 'notify' | 'data' | 'updates' | 'about';

export function SettingsScreen({ initialTab }: { initialTab?: TabId } = {}) {
  const s = useStyles(makeStyles);
  const app = useApp();
  const { lang, updater: up, numerals, appearance } = app;
  const align = useAlign();
  const n = useNum();
  const [draft, setDraft] = useState<Settings>(
    app.data.settings ?? { startDate: todayISO(), endDate: addDays(todayISO(), 365), stayDays: 15, leaveDays: 15 },
  );
  const [msg, setMsg] = useState('');
  // Where he left off: a stored tab wins over the default, and the first run opens on the first
  // tab rather than on something he has never chosen.
  const [tab, setTabState] = useState<TabId>(initialTab ?? app.data.settingsTab ?? 'service');
  const setTab = (next: TabId) => {
    setTabState(next);
    if (next !== app.data.settingsTab) app.setSettingsTab(next);
  };
  const [showUpdates, setShowUpdates] = useState(false);
  const [denied, setDenied] = useState(false);
  const [countdownDenied, setCountdownDenied] = useState(false);
  const [draftPhrase, setDraftPhrase] = useState('');
  const [editPhrase, setEditPhrase] = useState<{ id: string; text: string } | null>(null);
  const [phraseMsg, setPhraseMsg] = useState<string | null>(null);
  const [ringOpen, setRingOpen] = useState<'service' | 'stay' | 'leave' | null>(null);
  const [line, setLine] = useState('');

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

  /**
   * The countdown is a notification too, so it asks for the same permission, at the moment he
   * turns it on. If he says no, the switch stays off and the line under it says why, with a way
   * into the phone's settings - never a switch that looks on and does nothing.
   */
  const toggleCountdown = async () => {
    if (app.data.countdown) {
      app.setCountdown(false);
      setCountdownDenied(false);
      return;
    }
    const ok = await ensurePermission();
    setCountdownDenied(!ok);
    if (ok) app.setCountdown(true);
  };

  const openPhoneSettings = () => {
    void Linking.openSettings().catch(() => {});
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

  const pickBackupFolder = async () => {
    try {
      const p = await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!p.granted) return setMsg(t(lang, 'folderNo'));
      app.setBackupDir(p.directoryUri);
      setMsg(t(lang, 'folderSet'));
    } catch {
      setMsg(t(lang, 'folderErr'));
    }
  };

  const runBackupNow = async () => {
    const ok = await app.backupNow();
    setMsg(ok ? t(lang, 'backupDone') : t(lang, 'backupErr'));
  };


  const tabs: { id: TabId; label: StringKey; icon: IconName }[] = [
    { id: 'service', label: 'settingsTabService', icon: 'calendar' },
    { id: 'look', label: 'settingsTabLook', icon: 'crescent' },
    { id: 'phrases', label: 'settingsTabPhrases', icon: 'quote' },
    { id: 'notify', label: 'settingsTabNotify', icon: 'bell' },
    { id: 'data', label: 'settingsTabData', icon: 'file' },
    { id: 'updates', label: 'settingsTabUpdates', icon: 'refresh' },
    { id: 'about', label: 'settingsTabAbout', icon: 'info' },
  ];

  return (
    <Page>
      <Text style={[s.title, align]}>{t(lang, 'settings')}</Text>

      {/* The tabs: a tile each, an icon over the word, and the chosen one is the page's own ink
          on a raised surface. Six of them in two rows of three, with room to breathe. */}
      <View style={s.tabBar}>
        {tabs.map((x) => {
          const on = x.id === tab;
          return (
            <Pressable
              key={x.id}
              onPress={() => setTab(x.id)}
              style={({ pressed }) => [s.tab, on ? s.tabOn : null, pressed ? { opacity: 0.6 } : null]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(lang, x.label)}
              testID={`settings-tab-${x.id}`}
            >
              <Icon name={x.icon} color={on ? colors.text : colors.muted} size={20} strokeWidth={on ? 2 : 1.7} />
              <Text style={[s.tabText, on ? s.tabTextOn : null]} numberOfLines={1}>
                {t(lang, x.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'service' ? (
        <>
          <SectionMark>{t(lang, 'serviceLbl')}</SectionMark>
          <DateField label={t(lang, 'serviceStart')} value={draft.startDate} onChange={(v) => apply({ startDate: v })} />
          <DateField label={t(lang, 'serviceEnd')} value={draft.endDate} onChange={(v) => apply({ endDate: v })} />
          <NumberStepper label={t(lang, 'stayDays')} value={draft.stayDays} onChange={(v) => apply({ stayDays: v })} />
          <NumberStepper label={t(lang, 'leaveDays')} value={draft.leaveDays} onChange={(v) => apply({ leaveDays: v })} />

          <SectionMark>{t(lang, 'defaultKindLbl')}</SectionMark>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'kindLbl')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={draft.defaultKind ?? 'stay'}
                options={[
                  { id: 'stay' as const, label: t(lang, 'stay'), tone: colors.stay },
                  { id: 'leave' as const, label: t(lang, 'leave'), tone: colors.leave },
                ]}
                onChange={(k) => apply({ defaultKind: k })}
              />
            </View>
          </View>
          <Note>{t(lang, 'defaultKindHint')}</Note>
        </>
      ) : null}

      {tab === 'look' ? (
        <>
          <SectionMark>{t(lang, 'appearanceLbl')}</SectionMark>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'modeLbl')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={appearance.mode}
                options={[
                  { id: 'dark' as const, label: t(lang, 'darkLbl') },
                  { id: 'light' as const, label: t(lang, 'lightLbl') },
                ]}
                onChange={(m) => app.setMode(m)}
              />
            </View>
          </View>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'textSizeLbl')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={appearance.scale}
                options={[
                  { id: 's' as const, label: t(lang, 'sizeS') },
                  { id: 'm' as const, label: t(lang, 'sizeM') },
                  { id: 'l' as const, label: t(lang, 'sizeL') },
                ]}
                onChange={(k) => app.setScale(k)}
              />
            </View>
          </View>

          <SectionMark>{t(lang, 'shapeLbl')}</SectionMark>
          <View style={s.shapeRow}>
            {SHAPES.map((sh) => {
              const on = appearance.shape === sh;
              return (
                <Pressable
                  key={sh}
                  onPress={() => app.setShape(sh)}
                  style={({ pressed }) => [s.shapeTile, on ? { borderColor: colors.text } : null, pressed ? { opacity: 0.6 } : null]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(lang, shapeKey(sh))}
                  testID={`shape-${sh}`}
                >
                  <View style={s.shapePreview}>
                    <ServiceShape shape={sh} periods={PREVIEW_PERIODS} today={todayISO()} progress={0.35} compact />
                  </View>
                  <Text style={[s.shapeName, on ? { color: colors.text } : null]}>{t(lang, shapeKey(sh))}</Text>
                </Pressable>
              );
            })}
          </View>

          <SectionMark>{t(lang, 'paletteLbl')}</SectionMark>
          {PALETTE_ORDER.map((key, i) => {
            const older = i === HIS_THEMES.length;
            const on = appearance.palette === key;
            const set = seriesFor({ ...appearance, palette: key });
            return (
              <View key={key}>
                {older ? <SectionMark>{t(lang, 'paletteMoreLbl')}</SectionMark> : null}
              <Pressable
                onPress={() => app.setPalette(key)}
                style={({ pressed }) => [s.palRow, pressed ? { opacity: 0.6 } : null]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(lang, PALETTE_KEYS[key])}
                testID={`palette-${key}`}
              >
                <Text style={[s.palName, on ? { color: colors.text, fontWeight: '700' } : null]}>{t(lang, PALETTE_KEYS[key])}</Text>
                {/* A real preview rather than four swatches: the theme's own ground, its card,
                    and a bar in its two colours at the sizes they are actually used. */}
                <View style={[s.palPreview, { backgroundColor: (inks[key]?.dark ?? inks.current.dark).bg }]}>
                  <View style={[s.palPreviewCard, { backgroundColor: (inks[key]?.dark ?? inks.current.dark).surface }]}>
                    <View style={s.palPreviewBar}>
                      <View style={{ flex: 3, backgroundColor: set.stay, borderRadius: 2 }} />
                      <View style={{ flex: 2, backgroundColor: set.leave, borderRadius: 2 }} />
                      <View style={{ flex: 2, backgroundColor: set.stay + '3D', borderRadius: 2 }} />
                    </View>
                  </View>
                </View>
                {on ? <Icon name="check" color={colors.text} size={16} strokeWidth={2.4} /> : null}
              </Pressable>
              </View>
            );
          })}

          <SectionMark>{t(lang, 'accentOverrideLbl')}</SectionMark>
          <Note>{t(lang, 'accentOverrideHint')}</Note>
          <View style={s.swatchRow}>
            <Pressable
              onPress={() => app.setAccentOverride(null)}
              style={[s.ovChip, overrideFor(appearance) === null ? { borderColor: colors.text } : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: overrideFor(appearance) === null }}
              accessibilityLabel={t(lang, 'accentFromTheme')}
            >
              <View style={[s.ovDot, { backgroundColor: colors.stay }]} />
              <Text style={[s.ovText, overrideFor(appearance) === null ? { color: colors.text } : null]}>{t(lang, 'accentFromTheme')}</Text>
            </Pressable>
            {accentChoices(appearance).map((c) => {
              const on = overrideFor(appearance) === c.color;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => app.setAccentOverride(c.id)}
                  style={[s.swatchWrap, on ? { borderColor: colors.text } : null]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(lang, ('accent' + c.id.charAt(0).toUpperCase() + c.id.slice(1)) as StringKey)}
                  testID={`accent-${c.id}`}
                >
                  <View style={[s.swatch, { backgroundColor: c.color }]}>
                    {on ? <Icon name="check" color={ACCENTS[c.id].onAccent} size={14} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <SectionMark>{t(lang, 'ringsLbl')}</SectionMark>
          <Note>{t(lang, 'ringsHint')}</Note>
          {(['service', 'stay', 'leave'] as const).map((slot) => {
            const cur = slot === 'service' ? colors.ringService : slot === 'stay' ? colors.stay : colors.leave;
            const fromTheme = !appearance.rings?.[slot];
            const open = ringOpen === slot;
            const nameKey = slot === 'service' ? 'ringService' : slot === 'stay' ? 'ringStay' : 'ringLeave';
            return (
              <View key={slot}>
                <Pressable
                  onPress={() => setRingOpen(open ? null : slot)}
                  style={({ pressed }) => [s.ringRow, pressed ? { opacity: 0.6 } : null]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityLabel={t(lang, nameKey)}
                  testID={`ring-${slot}`}
                >
                  <View style={[s.ringDot, { backgroundColor: cur }]} />
                  <Text style={s.ringName}>{t(lang, nameKey)}</Text>
                  <Text style={s.ringVal}>{fromTheme ? t(lang, 'ringFromTheme') : cur.toUpperCase()}</Text>
                  <Icon name={open ? 'chevDown' : 'chevLeft'} color={colors.muted} size={16} strokeWidth={2} />
                </Pressable>
                {open ? (
                  <View style={s.ringGridWrap}>
                    <Pressable
                      onPress={() => app.setRing(slot, null)}
                      style={[s.ringThemeChip, fromTheme ? { borderColor: colors.text } : null]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: fromTheme }}
                      testID={`ring-${slot}-theme`}
                    >
                      <Text style={[s.ringThemeText, fromTheme ? { color: colors.text } : null]}>{t(lang, 'ringFromTheme')}</Text>
                    </Pressable>
                    <View style={s.ringGrid}>
                      {RING_COLOURS.map((c) => {
                        const on = (appearance.rings?.[slot] ?? '').toLowerCase() === c.toLowerCase();
                        return (
                          <Pressable
                            key={c}
                            onPress={() => app.setRing(slot, c)}
                            style={[s.ringSwatchWrap, on ? { borderColor: colors.text } : null]}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            accessibilityLabel={c.toUpperCase()}
                            testID={`ring-${slot}-${c.slice(1)}`}
                          >
                            <View style={[s.ringSwatch, { backgroundColor: c }]}>
                              {on ? <Icon name="check" color="#08090B" size={12} strokeWidth={3} /> : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}

          <SectionMark>{t(lang, 'numerals')}</SectionMark>
          <View style={s.pad}>
            <Segmented
              value={numerals}
              options={[
                { id: 'latin' as const, label: t(lang, 'numeralsLatin') },
                { id: 'arabic' as const, label: t(lang, 'numeralsArabic') },
              ]}
              onChange={(v) => app.setNumerals(v)}
            />
          </View>

          <SectionMark>{t(lang, 'language')}</SectionMark>
          <Entry label={lang === 'ar' ? 'العربية' : 'English'} value={lang === 'ar' ? 'English' : 'العربية'} chevron onPress={() => app.setLang(lang === 'ar' ? 'en' : 'ar')} last />
        </>
      ) : null}

      {tab === 'phrases' ? (
        <>
          <SectionMark>{t(lang, 'phrasesLbl')}</SectionMark>
          <Note>{t(lang, 'phrasesHint')}</Note>
          <View style={s.lineAdd}>
            <TextInput
              value={draftPhrase}
              onChangeText={setDraftPhrase}
              placeholder={t(lang, 'phrasePh')}
              placeholderTextColor={colors.muted}
              style={[s.input, align]}
              maxLength={200}
            />
            <Pressable
              onPress={() => {
                if (app.addPhrase(draftPhrase)) setDraftPhrase('');
                else setPhraseMsg(t(lang, 'phraseEmpty'));
              }}
              style={s.addBtn}
              accessibilityRole="button"
              accessibilityLabel={t(lang, 'phraseAdd')}
            >
              <Icon name="plus" color={colors.text} size={18} />
            </Pressable>
          </View>
          {phraseMsg ? <Note tone={colors.stay}>{phraseMsg}</Note> : null}

          {(app.data.phrases ?? []).length ? null : <Note>{t(lang, 'phrasesNone')}</Note>}
          {orderForList(app.data.phrases ?? []).map((p) => {
            const editing = editPhrase !== null && editPhrase.id === p.id;
            return (
              <View key={p.id} style={s.phraseRow}>
                {editing ? (
                  <TextInput
                    value={editPhrase?.text ?? ''}
                    onChangeText={(v) => setEditPhrase({ id: p.id, text: v })}
                    style={[s.input, align, { flex: 1 }]}
                    maxLength={200}
                    autoFocus
                  />
                ) : (
                  <Pressable style={{ flex: 1 }} onPress={() => setEditPhrase({ id: p.id, text: p.text })} accessibilityRole="button">
                    <Text style={[s.phraseText, align]}>{p.text}</Text>
                  </Pressable>
                )}
                {editing ? (
                  <Pressable
                    onPress={() => {
                      app.editPhrase(p.id, editPhrase?.text ?? p.text);
                      setEditPhrase(null);
                    }}
                    style={s.addBtn}
                    accessibilityRole="button"
                    accessibilityLabel={t(lang, 'saveLbl')}
                  >
                    <Icon name="check" color={colors.text} size={16} strokeWidth={2.6} />
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => app.setPhraseMore(p.id, !p.more)}
                    style={[s.moreChip, p.more ? { backgroundColor: colors.accent, borderColor: colors.accent } : null]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !!p.more }}
                    accessibilityLabel={t(lang, 'phraseMore')}
                  >
                    <Text style={[s.moreChipText, p.more ? { color: colors.onAccent } : null]}>{t(lang, 'phraseMore')}</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    const left = (app.data.phrases ?? []).filter((x) => x.id !== p.id).length;
                    if (!left) return setPhraseMsg(t(lang, 'phraseLast'));
                    setPhraseMsg(null);
                    app.removePhrase(p.id);
                  }}
                  style={s.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t(lang, 'deleteLbl')}
                >
                  <Icon name="minus" color={colors.muted} size={16} />
                </Pressable>
              </View>
            );
          })}
        </>
      ) : null}

      {tab === 'notify' ? (
        <>
          <SectionMark>{t(lang, 'notifications')}</SectionMark>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'notifications')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={app.data.notify ? 'on' : 'off'}
                options={[
                  { id: 'on' as const, label: t(lang, 'onLbl') },
                  { id: 'off' as const, label: t(lang, 'offLbl') },
                ]}
                onChange={(v) => {
                  if ((v === 'on') !== app.data.notify) void toggleNotify();
                }}
              />
            </View>
          </View>
          {denied ? <Note tone={colors.stay}>{t(lang, 'notifyPerm')}</Note> : null}
          {denied ? <Action label={t(lang, 'openPhoneSettings')} onPress={openPhoneSettings} icon="chevRight" /> : null}
          <Note>{t(lang, 'remindersHint')}</Note>

          <SectionMark>{t(lang, 'countdownToggle')}</SectionMark>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'countdownToggle')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={app.data.countdown ? 'on' : 'off'}
                options={[
                  { id: 'on' as const, label: t(lang, 'onLbl') },
                  { id: 'off' as const, label: t(lang, 'offLbl') },
                ]}
                onChange={(v) => {
                  if ((v === 'on') !== app.data.countdown) void toggleCountdown();
                }}
              />
            </View>
          </View>
          <Note>{t(lang, 'countdownHint')}</Note>
          {countdownDenied && !app.data.countdown ? (
            <>
              <Note tone={colors.stay}>{t(lang, 'countdownPerm')}</Note>
              <Action label={t(lang, 'openPhoneSettings')} onPress={openPhoneSettings} icon="chevRight" />
            </>
          ) : null}

          <SectionMark>{t(lang, 'weeklyPing')}</SectionMark>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t(lang, 'weeklyPing')}</Text>
            <View style={s.rowCtl}>
              <Segmented
                compact
                value={app.data.weeklyPing ? 'on' : 'off'}
                options={[
                  { id: 'on' as const, label: t(lang, 'onLbl') },
                  { id: 'off' as const, label: t(lang, 'offLbl') },
                ]}
                onChange={(v) => app.setWeekly(v === 'on')}
              />
            </View>
          </View>
        </>
      ) : null}

      {tab === 'data' ? (
        <>
          <SectionMark>{t(lang, 'autoBackupLbl')}</SectionMark>
          <Note>{t(lang, 'autoBackupHint')}</Note>
          <Action label={t(lang, 'chooseFolder')} onPress={() => void pickBackupFolder()} icon="chevRight" />
          {app.data.backupDir ? <Action label={t(lang, 'folderOk')} onPress={() => void runBackupNow()} icon="chevRight" tone={colors.leave} /> : null}
          <Entry label={t(lang, 'lastBackup')} value={app.data.backupAt ? `${n(backupAge ?? 0)} ${t(lang, 'daysUnit')}` : t(lang, 'neverBacked')} />
          {backupAge === null || backupAge > 30 ? <Note tone={colors.stay}>{t(lang, 'backupNudge')}</Note> : null}
          <Action label={t(lang, 'backupFile')} onPress={() => void saveBackupFile()} icon="file" strong />

          <SectionMark>{t(lang, 'restore')}</SectionMark>
          <Note>{t(lang, 'restoreHintFile')}</Note>
          <Action label={t(lang, 'restoreFile')} onPress={() => void restoreFromFile()} icon="refresh" strong />

          <SectionMark>{t(lang, 'sharePlan')}</SectionMark>
          <Action label={t(lang, 'sharePlan')} onPress={() => void sharePlan()} icon="share" />
          <Action label={t(lang, 'exportCal')} onPress={() => void exportCalendar()} icon="calendar" />

          <SectionMark>{t(lang, 'myLinesLbl')}</SectionMark>
          <Note>{t(lang, 'myLinesHint')}</Note>
          <View style={s.lineAdd}>
            <TextInput
              value={line}
              onChangeText={setLine}
              placeholder={t(lang, 'notePh')}
              placeholderTextColor={colors.muted}
              style={[s.input, { textAlign: align.textAlign }]}
            />
            <Pressable
              onPress={() => {
                if (app.addQuote(line)) setLine('');
              }}
              style={s.addBtn}
              accessibilityLabel={t(lang, 'addLbl')}
            >
              <Icon name="plus" color={colors.text} size={17} />
            </Pressable>
          </View>
          {(app.data.userQuotes ?? []).map((quote, i) => (
            <Entry
              key={`${quote}-${i}`}
              label={`\u201C${quote}\u201D`}
              value={t(lang, 'removeLbl')}
              tone={colors.danger}
              onPress={() => app.removeQuote(i)}
            />
          ))}
        </>
      ) : null}

      {tab === 'updates' ? (
        <>
          <SectionMark>{t(lang, 'updatesTitle')}</SectionMark>
          <Note>
            {up.state === 'checking' ? t(lang, 'checking')
              : up.state === 'uptodate' ? t(lang, 'upToDate')
              : up.state === 'error' ? t(lang, up.reason === 'checksum' || up.reason === 'size' ? 'badFile' : up.reason === 'noChecksum' ? 'noChecksum' : 'updateErr')
              : up.state === 'verifying' ? t(lang, 'verifying')
              : up.state === 'downloading' ? `${t(lang, 'downloading')} ${Math.round(up.progress * 100)}%`
              : up.state === 'installing' ? t(lang, 'opening')
              : up.state === 'needPermission' ? t(lang, 'needPermMsg')
              : up.state === 'available' && up.info ? `${t(lang, 'newVersion')} ${up.info.versionName}${up.info.notes ? ' \u00b7 ' + up.info.notes : ''}`
              : ' '}
          </Note>
          <Action label={t(lang, 'openUpdatesLbl')} onPress={() => setShowUpdates(true)} icon="download" strong={up.state === 'available' || up.state === 'otaAvailable'} />

          <SectionMark>{t(lang, 'checkLbl')}</SectionMark>
          <NativeCheck />
        </>
      ) : null}

      {tab === 'about' ? (
        <>
          <SectionMark>{t(lang, 'settingsTabAbout')}</SectionMark>
          <Entry label={t(lang, 'versionLbl')} value={VERSION_NAME} />
          <Entry label={t(lang, 'appName')} value={t(lang, 'cardTagline')} last />
          <Note>{t(lang, 'aboutBody')}</Note>
          <Note>{t(lang, 'privacyNote')}</Note>
        </>
      ) : null}

      {msg ? <Note>{msg}</Note> : null}
      <UpdateScreen visible={showUpdates} onClose={() => setShowUpdates(false)} />
      <View style={{ height: space.xxl }} />
    </Page>
  );
}

/** His ten, in the order he listed them. The theme list starts with these. */
const HIS_THEMES: PaletteName[] = ['midnight', 'emerald', 'galaxy', 'teal', 'rose', 'graphite', 'arctic', 'gold', 'indigo', 'slate'];

/** His themes first, then the older ones, with the custom pair last. */
const PALETTE_ORDER: PaletteName[] = [
  ...HIS_THEMES,
  'current', 'ink', 'cool', 'warm', 'steel', 'linen', 'jewel', 'mono', 'sand', 'olive', 'plum', 'coast', 'ember', 'custom',
];

const shapeKey = (sh: Shape) =>
  ({
    band: 'shapeBand',
    ring: 'shapeRing',
    arc: 'shapeArc',
    tally: 'shapeTally',
    figure: 'shapeFigure',
    halo: 'shapeHalo',
    bezel: 'shapeBezel',
    sunburst: 'shapeSunburst',
  } as const)[sh];

const PALETTE_KEYS: Record<PaletteName, StringKey> = {
  current: 'paletteCurrent',
  ink: 'paletteInk',
  cool: 'paletteCool',
  warm: 'paletteWarm',
  midnight: 'paletteMidnight',
  emerald: 'paletteEmerald',
  galaxy: 'paletteGalaxy',
  teal: 'paletteTeal',
  rose: 'paletteRose',
  graphite: 'paletteGraphite',
  arctic: 'paletteArctic',
  gold: 'paletteGold',
  indigo: 'paletteIndigo',
  slate: 'paletteSlate',
  steel: 'paletteSteel',
  linen: 'paletteLinen',
  jewel: 'paletteJewel',
  mono: 'paletteMono',
  sand: 'paletteSand',
  olive: 'paletteOlive',
  plum: 'palettePlum',
  coast: 'paletteCoast',
  ember: 'paletteEmber',
  custom: 'paletteCustom',
};

/** Four short periods, only for the tiles: a preview must never depend on his real data. */
const PREVIEW_PERIODS = [
  { kind: 'stay' as const, start: '2026-01-01', end: '2026-01-15' },
  { kind: 'leave' as const, start: '2026-01-16', end: '2026-01-30' },
  { kind: 'stay' as const, start: '2026-01-31', end: '2026-02-14' },
  { kind: 'leave' as const, start: '2026-02-15', end: '2026-03-01' },
];

const makeStyles = () =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: font.title, lineHeight: leading.title, fontWeight: '700', letterSpacing: -0.4 },
    tabBar: { marginTop: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
    tab: {
      flexBasis: '31%',
      flexGrow: 1,
      minHeight: 62,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: space.sm,
      paddingHorizontal: space.xs,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    tabOn: { backgroundColor: colors.surfaceAlt, borderColor: colors.borderHi },
    tabText: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, fontWeight: '600' },
    tabTextOn: { color: colors.text, fontWeight: '800' },
    back: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 36 },
    backText: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body, fontWeight: '700' },
    pad: { marginTop: space.sm },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowLabel: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body, flex: 1 },
    rowCtl: { flexDirection: 'row' },
    lineAdd: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
    input: { flex: 1, backgroundColor: 'transparent', color: colors.text, fontSize: font.body, lineHeight: leading.body, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderHi, paddingVertical: space.sm, minHeight: 40 },
    addBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm },
    swatchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap', marginTop: space.sm },
    phraseRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    phraseText: { color: colors.textDim, fontSize: font.body, lineHeight: leading.body },
    moreChip: { paddingHorizontal: 9, height: 28, justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: colors.borderHi },
    moreChipText: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny, fontWeight: '700' },
    iconBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    ovChip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: space.sm, height: 34, borderRadius: radius.sm, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.surfaceAlt },
    ovDot: { width: 12, height: 12, borderRadius: 3 },
    ringRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
    ringDot: { width: 16, height: 16, borderRadius: 8 },
    ringName: { flex: 1, color: colors.text, fontSize: font.label, lineHeight: leading.label },
    ringVal: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    ringGridWrap: { paddingHorizontal: space.lg, paddingBottom: space.md },
    ringThemeChip: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 6, marginBottom: space.sm },
    ringThemeText: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
    ringGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    ringSwatchWrap: { borderWidth: 1, borderColor: 'transparent', borderRadius: 12, padding: 2 },
    ringSwatch: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    ovText: { color: colors.muted, fontSize: font.small, lineHeight: leading.small, fontWeight: '700' },
    swatchWrap: { padding: 3, borderRadius: radius.sm, borderWidth: 1.5, borderColor: 'transparent' },
    swatch: { width: 30, height: 30, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
    swatchLbl: { color: colors.muted, fontSize: font.small, lineHeight: leading.small },
    shapeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
    shapeTile: { flexBasis: '22%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: space.sm, paddingHorizontal: 2, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
    shapePreview: { height: 40, justifyContent: 'center', width: '100%' },
    shapeName: { color: colors.muted, fontSize: 10, lineHeight: 14, fontWeight: '700' },
    palRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    palName: { flex: 1, color: colors.textDim, fontSize: font.body, lineHeight: leading.body },
    palDots: { flexDirection: 'row', gap: 5 },
    palPreview: { width: 56, height: 30, borderRadius: 7, padding: 4, justifyContent: 'center' },
    palPreviewCard: { borderRadius: 4, padding: 3, justifyContent: 'center' },
    palPreviewBar: { flexDirection: 'row', gap: 2, height: 5 },
    palDot: { width: 12, height: 12, borderRadius: 3 },
  });
