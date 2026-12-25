import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, leading, radius, space } from '../theme/tokens.ts';
import { t } from '../i18n/strings.ts';
import { useAlign, useNum, useStyles } from './common.tsx';
import type { Lang } from '../data/types.ts';
import type { UpdateInfo } from '../update/check.ts';
import type { UpdateState } from '../update/useUpdater.ts';

/**
 * The card that says a new version is out, on the home screen, without being asked for.
 *
 * It exists because the update screen is only found by someone who already knows to look: he was
 * four versions behind on a build he never heard about. The card is not a dialog - the page behind
 * it stays usable - and it goes away for good once he has seen that version, so it costs him one
 * tap either way.
 */
export function UpdateCard({
  info,
  state,
  progress,
  lang,
  onInstall,
  onDismiss,
}: {
  info: UpdateInfo;
  state: UpdateState;
  progress: number;
  lang: Lang;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  const s = useStyles(makeStyles);
  const n = useNum();
  const a = useAlign();
  const busy = state === 'downloading' || state === 'verifying' || state === 'installing';
  const pct = `${n(Math.round(Math.max(0, Math.min(1, progress)) * 100))}${lang === 'ar' ? '٪' : '%'}`;
  const label = state === 'verifying' ? t(lang, 'upVerifying') : state === 'installing' ? t(lang, 'upInstalling') : t(lang, 'upDownloading');
  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.dot} />
        <Text style={[s.title, a]}>{t(lang, 'upNewTitle')}</Text>
        <Text style={s.ver}>{`\u2068${info.versionName}\u2069`}</Text>
      </View>
      {info.notes ? <Text style={[s.notes, a]}>{info.notes}</Text> : null}
      {busy ? (
        <View style={s.progressWrap}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${Math.round(Math.max(0.02, Math.min(1, progress)) * 100)}%` }]} />
          </View>
          <Text style={s.progressLbl}>{`${label} ${pct}`}</Text>
        </View>
      ) : (
        <View style={s.actions}>
          <Pressable onPress={onInstall} style={({ pressed }) => [s.primary, pressed ? { opacity: 0.8 } : null]} accessibilityRole="button">
            <Text style={s.primaryTxt}>{t(lang, 'upNow')}</Text>
          </Pressable>
          <Pressable onPress={onDismiss} style={s.secondary} accessibilityRole="button">
            <Text style={s.secondaryTxt}>{t(lang, 'upLater')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  card: {
    marginTop: space.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.leave },
  title: { flex: 1, color: colors.text, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
  ver: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
  notes: { color: colors.textDim, fontSize: font.tiny, lineHeight: leading.body },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  primary: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: space.lg },
  primaryTxt: { color: colors.onAccent, fontSize: font.label, lineHeight: leading.label, fontWeight: '700' },
  secondary: { paddingVertical: 8, paddingHorizontal: space.sm },
  secondaryTxt: { color: colors.muted, fontSize: font.label, lineHeight: leading.label },
  progressWrap: { gap: 6, marginTop: space.xs },
  progressTrack: { height: 3, borderRadius: 2, backgroundColor: colors.surfaceHi, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.leave },
  progressLbl: { color: colors.muted, fontSize: font.tiny, lineHeight: leading.tiny },
  });
