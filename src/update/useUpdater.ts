import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { verifyAndInstall, type ApplyResult } from './apk.ts';
import { androidPlatform, startApkDownload, type ResumableDownload } from './platform.ts';
import { fetchLatest, isNewer, type UpdateInfo } from './check.ts';
import { otaApply, otaCheck, otaFetch, otaStatus, type OtaCheck, type OtaStatus } from './ota.ts';
import { speedEta, type ProgressSample } from './eta.ts';
import { hasNativeUpdater, installUpdateNative, installedVersionCode, openInstallerNative, updateStatusNative } from '../native/updater.ts';
import { shouldUseNative } from './choice.ts';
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
  | 'ready'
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
  /** How long each step of the last APK update took, in milliseconds. Measured, not estimated. */
  const [timings, setTimings] = useState<{ download: number; verify: number; install: number } | null>(null);
  const [reason, setReason] = useState<'noChecksum' | 'size' | 'download' | 'checksum' | 'install' | 'package' | 'signer' | 'older' | 'same' | null>(null);
  /** True while the download belongs to the Android service rather than to this screen. */
  const [native, setNative] = useState(false);
  const stateRef = useRef<UpdateState>('idle');
  stateRef.current = state;

  // What is actually installed, not what this bundle was built as: an OTA can land on an APK
  // that is newer than the JS inside it, and comparing against the bundle offers a downgrade.
  const installed = useRef<number>(installedVersionCode() ?? VERSION_CODE);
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
    if (latest && isNewer(latest, installed.current)) {
      setLane('apk');
      return setState('available');
    }
    if (!latest) return setState('error');
    return setState('uptodate');
  }, []);

  useEffect(() => {
    if (autoCheck) void check();
  }, [autoCheck, check]);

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
    if (!info || !isNewer(info, installed.current)) return;
    resetProgress();
    setReason(null);
    setNative(true);
    setState('downloading');
    setTotal(info.size ?? 0);
    const name = `ajaza-${info.versionName}.apk`;
    // The native path first: it streams the file, hashes it as the bytes pass and verifies the
    // signer on the Android side, so nothing 33 MB ever enters JavaScript. The JavaScript path
    // below stays as the fallback for a bundle that lands before the APK that carries it.
    const t0 = Date.now();
    let tDownload = 0;
    if (shouldUseNative(hasNativeUpdater(), info.sha256) && info.sha256) {
      try {
        const r = await installUpdateNative(info.apkUrl, info.sha256, installed.current, name, (e) => {
          if (e.phase === 'download') {
            const now = Date.now();
            samples.current = [...samples.current.slice(-40), { t: now, bytes: e.written }];
            const rate = speedEta(samples.current, e.total || e.written);
            setBytes(e.written);
            setTotal(e.total || e.written);
            setProgress(e.total > 0 ? e.written / e.total : 0);
            setBps(rate.bps);
            setEtaSec(rate.etaSec);
          } else if (e.phase === 'verify') {
            if (!tDownload) tDownload = Date.now() - t0;
            setState('verifying');
          } else if (e.phase === 'install') {
            if (!tDownload) tDownload = Date.now() - t0;
            setTimings({ download: tDownload, verify: Date.now() - t0 - tDownload, install: 0 });
            setState('installing');
          }
        });
        if (r.ok) return setState(r.phase === 'ready' ? 'ready' : 'installing');
        if (r.reason === 'needPermission') {
          setReason('install');
          return setState('needPermission');
        }
        setReason(
          r.reason === 'checksum' || r.reason === 'package' || r.reason === 'signer' || r.reason === 'older' || r.reason === 'same'
            ? r.reason
            : 'download',
        );
        return setState('error');
      } catch {
        setReason('download');
        return setState('error');
      }
    }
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
    if (!handle.current) {
      // The bytes are in the service, not here: asking for the update again picks the file up
      // where it stopped instead of starting over.
      await start();
      return;
    }
    try {
      setState('downloading');
      await handle.current.resume();
    } catch {
      setReason('download');
      setState('error');
    }
  }, [start]);

  /** The file is down and checked; this is the tap that opens Android's installer. */
  const installNow = useCallback(async () => {
    setState('installing');
    const opened = await openInstallerNative();
    if (!opened) {
      setReason('install');
      setState('error');
    }
  }, []);

  // Coming back to the app: a download that was running when he left is still running in the
  // service. Attach to it, or show what it finished, rather than leaving the sheet on an old number.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      const live = updateStatusNative();
      if (live && (live.phase === 'download' || live.phase === 'verify')) {
        const s0 = stateRef.current;
        if (s0 !== 'downloading' && s0 !== 'verifying') void start();
        return;
      }
      if (live && live.phase === 'ready') return setState('ready');
      if (live && live.phase === 'install') return setState('installing');
      if (Date.now() - lastCheck.current > 6 * 3600 * 1000) void check();
    });
    return () => sub.remove();
  }, [check, start]);

  // A number that stopped moving is not a download in progress. Ask the service, and say so.
  useEffect(() => {
    if (state !== 'downloading') return;
    const id = setInterval(() => {
      const live = updateStatusNative();
      if (!live) return;
      if (live.phase === 'ready') return setState('ready');
      if (live.phase === 'error') {
        setReason('download');
        return setState('error');
      }
      if (live.phase === 'download' && live.updatedAt > 0 && Date.now() - live.updatedAt > 15000) setState('paused');
    }, 5000);
    return () => clearInterval(id);
  }, [state]);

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
    /** What the package manager says is installed, and what the published manifest says. */
    installedCode: installed.current,
    publishedCode: info?.versionCode ?? null,
    timings,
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
    installNow,
    /** True when the download is the Android service's, which cannot be paused from here. */
    native,
    applyOta,
    openInstallSettings,
  };
}
