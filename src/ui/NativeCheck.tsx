import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Notifications from 'expo-notifications';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { colors } from '../theme/colors.ts';
import { font, space } from '../theme/tokens.ts';
import { Card, Chip, Label, useAlign, useStyles } from './common.tsx';

/**
 * A one-tap check of the phone-side pieces the app leans on.
 *
 * Every one of them can fail without a word when the build that carries them is wrong,
 * which is exactly how a dead button looks. This turns that silence into one plain line
 * per piece, so a failure is something we can see instead of guess at.
 */

export interface CheckLine {
  key: 'checkFile' | 'checkShare' | 'checkNotify';
  ok: boolean;
  detail: string;
}

const msg = (e: unknown) => String((e as { message?: string })?.message ?? e).slice(0, 80);

async function checkFile(): Promise<CheckLine> {
  try {
    const uri = `${FS.cacheDirectory ?? ''}ajaza-check.txt`;
    await FS.writeAsStringAsync(uri, 'ok');
    const back = await FS.readAsStringAsync(uri);
    return { key: 'checkFile', ok: back === 'ok', detail: back === 'ok' ? '' : 'empty' };
  } catch (e) {
    return { key: 'checkFile', ok: false, detail: msg(e) };
  }
}

async function checkShare(): Promise<CheckLine> {
  try {
    const ok = await Sharing.isAvailableAsync();
    return { key: 'checkShare', ok, detail: ok ? '' : 'unavailable' };
  } catch (e) {
    return { key: 'checkShare', ok: false, detail: msg(e) };
  }
}

async function checkNotify(): Promise<CheckLine> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return { key: 'checkNotify', ok: p.status === 'granted', detail: p.status };
  } catch (e) {
    return { key: 'checkNotify', ok: false, detail: msg(e) };
  }
}

export function NativeCheck() {
  const s = useStyles(makeStyles);
  const { lang } = useApp();
  const a = useAlign();
  const [lines, setLines] = useState<CheckLine[] | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const out = [await checkFile(), await checkShare(), await checkNotify()];
    setLines(out);
    setBusy(false);
  };

  return (
    <Card>
      <Label>{t(lang, 'checkLbl')}</Label>
      <Text style={[s.hint, a]}>{t(lang, 'checkHint')}</Text>
      <View style={{ marginTop: space.sm }}>
        <Chip label={busy ? t(lang, 'checking') : t(lang, 'checkRun')} onPress={() => void run()} />
      </View>
      {lines
        ? lines.map((l) => (
            <View key={l.key} style={s.line}>
              <Text style={[s.name, a]}>{t(lang, l.key)}</Text>
              <Text style={[s.state, { color: l.ok ? colors.leave : colors.danger }]}>
                {l.ok ? t(lang, 'checkOk') : t(lang, 'checkFail')}
                {l.detail ? ` · ${l.detail}` : ''}
              </Text>
            </View>
          ))
        : null}
    </Card>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    hint: { color: colors.muted, fontSize: font.small, lineHeight: 18, marginTop: 4 },
    line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm, gap: space.sm },
    name: { color: colors.textDim, fontSize: font.small, flex: 1 },
    state: { fontSize: font.small, fontWeight: '700' },
  });
