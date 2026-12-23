export interface ProgressSample {
  /** Milliseconds. */
  t: number;
  bytes: number;
}

export interface Rate {
  /** Bytes per second over the recent window, 0 when nothing is moving. */
  bps: number;
  /** Seconds left at that rate, null when it cannot be known yet. */
  etaSec: number | null;
}

/**
 * Speed and time left from the last few progress samples.
 * The window is short on purpose: a stall shows up as "slow" within seconds instead of
 * being averaged away by the whole download, and a fast start does not flatter a slow tail.
 */
export function speedEta(samples: ProgressSample[], total: number, windowMs = 4000): Rate {
  if (samples.length < 2) return { bps: 0, etaSec: null };
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].t <= last.t - windowMs) {
      first = samples[i];
      break;
    }
  }
  const dt = (last.t - first.t) / 1000;
  const db = last.bytes - first.bytes;
  if (dt <= 0 || db <= 0) return { bps: 0, etaSec: null };
  const bps = db / dt;
  const left = Math.max(total - last.bytes, 0);
  return { bps, etaSec: bps > 0 ? Math.round(left / bps) : null };
}

const KB = 1024;

/** A byte count as a number and a unit, so the screen can name the unit in the user's language. */
export function humanBytes(n: number): { value: string; unit: 'KB' | 'MB' | 'GB' } {
  if (!Number.isFinite(n) || n <= 0) return { value: '0', unit: 'KB' };
  if (n >= 1024 * KB * KB) return { value: (n / (1024 * KB * KB)).toFixed(1), unit: 'GB' };
  if (n >= KB * KB) return { value: (n / (KB * KB)).toFixed(1), unit: 'MB' };
  return { value: Math.max(1, Math.round(n / KB)).toString(), unit: 'KB' };
}

/** "2:05" or "18 ث" style: minutes and seconds, nothing else. */
export function humanEta(sec: number | null): { minutes: number; seconds: number } | null {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return null;
  if (sec > 99 * 60) return null;
  return { minutes: Math.floor(sec / 60), seconds: Math.round(sec % 60) % 60 };
}
