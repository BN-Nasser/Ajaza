import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors.ts';
import { font, radius } from '../theme/tokens.ts';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { Bar, Card, Chip, SectionTitle, useAlign, useNum, useStyles } from '../ui/common.tsx';
import { Icon } from '../ui/Icon.tsx';
import { humanBytes, humanEta } from '../update/eta.ts';
import { VERSION_NAME } from '../version.ts';

/** Size, speed and time left, in the user's digits and units. */
function useReadable() {
  const n = useNum();
  const { lang } = useApp();
  const unit = (u: 'KB' | 'MB' | 'GB') => (u === 'KB' ? t(lang, 'kbUnit') : u === 'MB' ? t(lang, 'mbUnit') : t(lang, 'gbUnit'));
  return {
    size(bytes: number) {
      const h = humanBytes(bytes);
      return `${n(h.value)} ${unit(h.unit)}`;
    },
    speed(bps: number) {
      if (bps <= 0) return '—';
      const h = humanBytes(bps);
      return `${n(h.value)} ${unit(h.unit)}${t(lang, 'perSec')}`;
    },
    eta(sec: number | null) {
      const h = humanEta(sec);
      if (!h) return '—';
      return h.minutes > 0 ? `${n(h.minutes)} ${t(lang, 'minUnit')} ${n(h.seconds)} ${t(lang, 'secUnit')}` : `${n(h.seconds)} ${t(lang, 'secUnit')}`;
    },
  };
}

export function UpdateScreen({ visible, onClose }: { visible: boolean; onClose(): void }) {
  const s = useStyles(makeStyles);
  const { updater: up, lang } = useApp();
  const a = useAlign();
  const r = useReadable();
  const n = useNum();

  const pct = Math.round(up.progress * 100);
  const busy = up.state === 'downloading' || up.state === 'paused' || up.state === 'verifying' || up.state === 'otaFetching';
  const apkSize = up.total > 0 ? up.total : up.info?.size ?? 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.grip} />
        <View style={s.head}>
          <Text style={[s.title, a]}>{t(lang, 'updatesTitle')}</Text>
          <Pressable onPress={onClose} style={s.close} accessibilityLabel={t(lang, 'cancel')}>
            <Icon name="chevDown" color={colors.muted} size={20} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 10 }}>
          <View style={s.meta}>
            <View style={s.metaItem}>
              <SectionTitle>{t(lang, 'versionLbl')}</SectionTitle>
              <Text style={s.metaVal}>{VERSION_NAME}</Text>
            </View>
            {up.status.channel ? (
              <View style={s.metaItem}>
                <SectionTitle>{t(lang, 'channelLbl')}</SectionTitle>
                <Text style={s.metaVal}>{up.status.channel}</Text>
              </View>
            ) : null}
            {up.status.runtime ? (
              <View style={s.metaItem}>
                <SectionTitle>{t(lang, 'runtimeLbl')}</SectionTitle>
                <Text style={s.metaVal}>{up.status.runtime}</Text>
              </View>
            ) : null}
          </View>

          {up.state === 'checking' ? (
            <Card>
              <Text style={[s.body, a]}>{t(lang, 'checking')}</Text>
            </Card>
          ) : null}

          {up.state === 'uptodate' ? (
            <Card accent={colors.leave}>
              <View style={s.row}>
                <Icon name="check" color={colors.leave} size={18} />
                <Text style={[s.strong, a]}>{t(lang, 'upToDate')}</Text>
              </View>
            </Card>
          ) : null}

          {/* The small bundle: no APK, no installer. */}
          {up.state === 'otaAvailable' || up.state === 'otaFetching' || up.state === 'otaReady' ? (
            <Card accent={colors.leave}>
              <View style={s.row}>
                <Icon name="bolt" color={colors.leave} size={16} />
                <SectionTitle>{t(lang, 'otaLbl')}</SectionTitle>
              </View>
              <Text style={[s.body, a, { marginTop: 8 }]}>{t(lang, up.state === 'otaReady' ? 'otaReadyLbl' : 'otaAvailableBody')}</Text>
              {up.state === 'otaFetching' ? (
                <View style={{ marginTop: 12 }}>
                  <Text style={[s.tiny, a, { marginBottom: 6 }]}>{t(lang, 'otaFetchingLbl')}</Text>
                  <Bar value={0.35} color={colors.leave} height={8} />
                </View>
              ) : null}
              {up.state === 'otaAvailable' ? (
                <View style={{ marginTop: 12 }}>
                  <Chip tone={colors.leave} label={t(lang, 'otaDownload')} onPress={() => void up.start()} />
                </View>
              ) : null}
              {up.state === 'otaReady' ? (
                <>
                  <View style={{ marginTop: 12 }}>
                    <Chip tone={colors.leave} label={t(lang, 'otaRestart')} onPress={() => void up.applyOta()} />
                  </View>
                  <Text style={[s.tiny, a, { marginTop: 8 }]}>{t(lang, 'otaNextLaunch')}</Text>
                </>
              ) : null}
            </Card>
          ) : null}

          {/* The full file: only when something native changed. */}
          {up.state === 'available' || up.state === 'downloading' || up.state === 'paused' || up.state === 'verifying' || up.state === 'ready' || up.state === 'installing' || up.state === 'needPermission' || up.state === 'error' ? (
            <Card accent={colors.stay}>
              <View style={s.row}>
                <Icon name="download" color={colors.stay} size={16} />
                <SectionTitle>{t(lang, 'apkLbl')}</SectionTitle>
              </View>
              <Text style={[s.body, a, { marginTop: 8 }]}>{t(lang, 'apkBody')}</Text>

              {up.info ? (
                <View style={s.stats}>
                  <View style={s.stat}>
                    <SectionTitle>{t(lang, 'sizeLbl')}</SectionTitle>
                    <Text style={s.statVal}>{r.size(apkSize)}</Text>
                  </View>
                  {up.state === 'downloading' || up.state === 'paused' ? (
                    <>
                      <View style={s.stat}>
                        <SectionTitle>{t(lang, 'speedLbl')}</SectionTitle>
                        <Text style={s.statVal}>{r.speed(up.bps)}</Text>
                      </View>
                      <View style={s.stat}>
                        <SectionTitle>{t(lang, 'etaLbl')}</SectionTitle>
                        <Text style={s.statVal}>{r.eta(up.etaSec)}</Text>
                      </View>
                    </>
                  ) : null}
                </View>
              ) : null}

              {up.state === 'downloading' || up.state === 'paused' ? (
                <View style={{ marginTop: 12 }}>
                  <Bar value={up.progress} color={up.state === 'paused' ? colors.muted : colors.stay} height={10} />
                  {up.timings ? (
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
                      {`${t(lang, 'timingLbl')} · ${(up.timings.download / 1000).toFixed(1)}s · ${(up.timings.verify / 1000).toFixed(1)}s`}
                    </Text>
                  ) : null}
                  <View style={s.barMeta}>
                    <Text style={s.tiny}>
                      {up.state === 'paused' ? t(lang, 'pausedLbl') : `${n(pct)}%`}
                    </Text>
                    <Text style={s.tiny}>
                      {r.size(up.bytes)} / {r.size(apkSize)}
                    </Text>
                  </View>
                  <View style={{ marginTop: 10 }}>
                    {up.state === 'downloading' ? (
                      up.native ? (
                        // The service owns these bytes: it keeps going when the app is away, so
                        // there is nothing here to pause, and saying so is better than a dead button.
                        <Text style={[s.tiny, a]}>{t(lang, 'keepsRunning')}</Text>
                      ) : (
                        <Chip label={t(lang, 'pauseLbl')} onPress={() => void up.pause()} />
                      )
                    ) : (
                      <Chip tone={colors.stay} label={t(lang, 'resumeLbl')} onPress={() => void up.resume()} />
                    )}
                  </View>
                </View>
              ) : null}

              {up.state === 'available' ? (
                <View style={{ marginTop: 12 }}>
                  <Chip tone={colors.stay} label={t(lang, 'downloadInstall')} onPress={() => void up.start()} />
                </View>
              ) : null}

              {up.state === 'verifying' ? <Text style={[s.body, a, { marginTop: 10 }]}>{t(lang, 'verifying')}</Text> : null}
              {up.state === 'ready' ? (
                <>
                  <Text style={[s.body, a, { marginTop: 10 }]}>{t(lang, 'readyMsg')}</Text>
                  <View style={{ marginTop: 10 }}>
                    <Chip tone={colors.leave} label={t(lang, 'installNow')} onPress={() => void up.installNow()} />
                  </View>
                </>
              ) : null}
              {up.state === 'installing' ? <Text style={[s.body, a, { marginTop: 10 }]}>{t(lang, 'opening')}</Text> : null}
              {up.state === 'needPermission' ? (
                <>
                  <Text style={[s.body, a, { marginTop: 10 }]}>{t(lang, 'needPermMsg')}</Text>
                  <View style={{ marginTop: 10 }}>
                    <Chip tone={colors.stay} label={t(lang, 'openSettings')} onPress={() => void up.openInstallSettings()} />
                  </View>
                </>
              ) : null}
              {up.state === 'error' ? (
                <>
                  <Text style={[s.body, a, { marginTop: 10, color: colors.danger }]}>
                    {up.reason === 'noChecksum'
                      ? t(lang, 'noChecksum')
                      : up.reason === 'checksum' || up.reason === 'size'
                        ? t(lang, 'badFile')
                        : up.reason === 'signer' || up.reason === 'package'
                          ? t(lang, 'wrongApp')
                          : up.reason === 'older'
                            ? t(lang, 'olderFile')
                            : up.reason === 'same'
                              ? t(lang, 'sameFile')
                            : t(lang, 'updateErr')}
                  </Text>
                  <View style={{ marginTop: 10 }}>
                    <Chip label={t(lang, 'retryLbl')} onPress={() => void up.check()} />
                  </View>
                </>
              ) : null}
            </Card>
          ) : null}

          {!up.status.supported ? (
            <Card>
              <Text style={[s.tiny, a]}>{t(lang, 'otaUnsupported')}</Text>
            </Card>
          ) : null}

          {/* Two numbers, side by side: what the phone reports it has, and what the manifest
              advertises. A report like "it offered me an older release" is settled from here. */}
          <Text style={[s.tiny, a, { marginTop: 10 }]}>
            {`${t(lang, 'installedLbl')} ${n(up.installedCode)} · ${t(lang, 'publishedLbl')} ${
              up.publishedCode === null ? t(lang, 'unknownLbl') : n(up.publishedCode)
            }`}
          </Text>

          <View style={s.footer}>
            <Text style={[s.tiny, a]}>
              {t(lang, 'lastCheckedLbl')}
              {up.checkedAt ? ` · ${new Date(up.checkedAt).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}
            </Text>
            <Pressable onPress={() => void up.check()} disabled={busy} style={s.refresh}>
              <Icon name="refresh" color={busy ? colors.border : colors.muted} size={16} />
              <Text style={[s.tiny, { color: busy ? colors.border : colors.muted }]}>{t(lang, 'checkUpdate')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000AA' },
  sheet: { backgroundColor: colors.bg, borderTopColor: colors.borderHi, borderTopWidth: StyleSheet.hairlineWidth, padding: 18, paddingBottom: 26, maxHeight: '88%' },
  grip: { alignSelf: 'center', width: 36, height: 3, borderRadius: 2, backgroundColor: colors.surfaceHi, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', letterSpacing: -0.4 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', gap: 18, marginBottom: 14 },
  metaItem: { gap: 4 },
  metaVal: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strong: { color: colors.text, fontSize: font.value, fontWeight: '700' },
  body: { color: colors.textDim, fontSize: font.label, lineHeight: 20 },
  tiny: { color: colors.muted, fontSize: font.small },
  stats: { flexDirection: 'row', gap: 18, marginTop: 12 },
  stat: { gap: 4 },
  statVal: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  barMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
});
