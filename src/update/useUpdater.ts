import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { verifyAndInstall, type ApplyResult } from './apk.ts';
import { androidPlatform, startApkDownload, type ResumableDownload } from './platform.ts';
import { fetchLatest, isNewer, type UpdateInfo } from './check.ts';
import { otaApply, otaCheck, otaFetch, otaStatus, type OtaCheck, type OtaStatus } from './ota.ts';
import { speedEta, type ProgressSample } from './eta.ts';
import { MANIFEST_URL, VERSION_CODE } from '../version.ts';

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'uptodate'
  | 'otaAvailable'
  | 'otaFetching'
  | 'otaReady'
  | 'available'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'installing'
  | 'needPermission'
  | 'error';

export type Lane = 'ota' | 'apk' | null;

/**
 * Two ways an update can arrive.
 * A JS-only change comes as a small bundle from EAS Update and needs no APK download.
 * A change to anything native needs a new APK, which is downloaded, checked against its
 * published hash and handed to Android's installer.
 */
export function useUpdater(autoCheck = true) {
  const [state, setState] = useState<UpdateState>('idle');
  const [lane, setLane] = useState<Lane>(null);
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [ota, setOta] = useState<OtaCheck | null>(null);
  const [status, setStatus] = useState<OtaStatus>(() => otaStatus());
  const [progress, setProgress] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [total, setTotal] = useState(0);
  const [bps, setBps] = useState(0);
  const [etaSec, setEtaSec] = useState<number | null>(null);
  const [checkedAt, setCheckedAt] = useState(0);
  const [reason, setReason] = useState<Exclude<ApplyResult, { ok: true }>['reason'] | null>(null);

  const lastCheck = useRef(0);
  const samples = useRef<ProgressSample[]>([]);
  const handle = useRef<ResumableDownload | null>(null);
  const uri = useRef<string | null>(null);

  const check = useCallback(async () => {
    lastCheck.current = Date.now();
    setState('checking');
    setLane(null);
    setReason(null);
    const s = otaStatus();
    setStatus(s);
    const [bundle, latest] = await Promise.all([s.supported ? otaCheck() : Promise.resolve({ available: false }), fetchLatest(MANIFEST_URL)]);
    setOta(bundle);
    setInfo(latest);
    setCheckedAt(Date.now());
    if (bundle.available) {
      setLane('ota');
      return setState('otaAvailable');
    }
    if (latest && isNewer(latest, VERSION_CODE)) {
      setLane('apk');
      return setState('available');
    }
    if (!latest) return setState('error');
    return setState('uptodate');
  }, []);

  useEffect(() => {
    if (autoCheck) void check();
  }, [autoCheck, check]);

  // A release published while the app sat open should still reach him: re-check on the way back in.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && Date.now() - lastCheck.current > 6 * 3600 * 1000) void check();
    });
    return () => sub.remove();
  }, [check]);

  const resetProgress = () => {
    samples.current = [];
    setBytes(0);
    setTotal(0);
    setBps(0);
    setEtaSec(null);
    setProgress(0);
  };

  /** Download the small bundle, or start the APK download. */
  const start = useCallback(async () => {
    if (state === 'otaAvailable' || lane === 'ota') {
      setState('otaFetching');
      const ok = await otaFetch();
      setState(ok ? 'otaReady' : 'error');
      return;
    }
    if (!info || !isNewer(info, VERSION_CODE)) return;
    resetProgress();
    setReason(null);
    setState('downloading');
    setTotal(info.size ?? 0);
    const name = `ajaza-${info.versionName}.apk`;
    try {
      const dl = await startApkDownload(info.apkUrl, name, (written, t) => {
        const now = Date.now();
        samples.current = [...samples.current.slice(-40), { t: now, bytes: written }];
        const rate = speedEta(samples.current, t || written);
        setBytes(written);
        setTotal(t || written);
        setProgress(t > 0 ? written / t : 0);
        setBps(rate.bps);
        setEtaSec(rate.etaSec);
      });
      handle.current = dl;
      uri.current = await dl.promise;
      setState('verifying');
      const r = await verifyAndInstall(info, uri.current, androidPlatform);
      if (r.ok) return setState('installing');
      setReason(r.reason);
      setState(r.reason === 'install' ? 'needPermission' : 'error');
    } catch {
      setReason('download');
      setState('error');
    }
  }, [info, lane, state]);

  const pause = useCallback(async () => {
    if (!handle.current) return;
    try {
      await handle.current.pause();
      setState('paused');
    } catch {
      /* the download may have just finished; leave the state alone */
    }
  }, []);

  const resume = useCallback(async () => {
    if (!handle.current) return;
    try {
      setState('downloading');
      await handle.current.resume();
    } catch {
      setReason('download');
      setState('error');
    }
  }, []);

  /** Restart into the downloaded bundle. Android also applies it on the next cold start by itself. */
  const applyOta = useCallback(async () => {
    await otaApply().catch(() => setState('error'));
  }, []);

  const openInstallSettings = useCallback(async () => {
    if (androidPlatform.openInstallSettings) await androidPlatform.openInstallSettings().catch(() => {});
  }, []);

  /** Kept for the old call sites: one button that does the right thing for whichever lane is active. */
  const install = start;

  return {
    state,
    lane,
    info,
    ota,
    status,
    progress,
    bytes,
    total,
    bps,
    etaSec,
    checkedAt,
    reason,
    check,
    start,
    install,
    pause,
    resume,
    applyOta,
    openInstallSettings,
  };
}
