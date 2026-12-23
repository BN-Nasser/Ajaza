import test from 'node:test';
import assert from 'node:assert/strict';
import { applyUpdate, type UpdatePlatform } from './apk.ts';
import { sha256Hex } from './sha256.ts';

const bytes = new Uint8Array([1, 2, 3, 4, 5]);
const info = { versionCode: 2, versionName: '0.2.0', apkUrl: 'https://github.com/BN-Nasser/Ajaza-releases/releases/download/v0.2.0/a.apk', sha256: sha256Hex(bytes), size: 5 };
const mk = (b = bytes, log: string[] = []): UpdatePlatform => ({
  download: async (_u, _n, p) => { p(0.5); p(1); log.push('dl'); return 'file:///c/a.apk'; },
  readBytes: async () => b,
  remove: async () => { log.push('rm'); },
  install: async () => { log.push('install'); },
});

test('installs a file that matches', async () => {
  const log: string[] = [];
  assert.deepEqual(await applyUpdate(info, mk(bytes, log), () => {}), { ok: true });
  assert.deepEqual(log, ['dl', 'install']);
});
test('deletes and refuses a wrong checksum or size', async () => {
  const log: string[] = [];
  assert.deepEqual(await applyUpdate(info, mk(new Uint8Array([9, 9, 9, 9, 9]), log), () => {}), { ok: false, reason: 'checksum' });
  assert.deepEqual(log, ['dl', 'rm']);
  assert.deepEqual(await applyUpdate(info, mk(new Uint8Array([1]), []), () => {}), { ok: false, reason: 'size' });
});
test('refuses a manifest without a checksum', async () => {
  assert.deepEqual(await applyUpdate({ ...info, sha256: undefined }, mk(), () => {}), { ok: false, reason: 'noChecksum' });
});
test('reports download and install failures', async () => {
  const p = mk();
  assert.deepEqual(await applyUpdate(info, { ...p, download: async () => { throw new Error('x'); } }, () => {}), { ok: false, reason: 'download' });
  assert.deepEqual(await applyUpdate(info, { ...p, install: async () => { throw new Error('x'); } }, () => {}), { ok: false, reason: 'install' });
});

test('reuses a verified cached download instead of downloading again', async () => {
  const log: string[] = [];
  const p: UpdatePlatform = {
    cached: async () => 'file:///c/ajaza-0.2.0.apk',
    download: async () => { log.push('dl'); return 'file:///c/ajaza-0.2.0.apk'; },
    readBytes: async () => bytes,
    remove: async () => { log.push('rm'); },
    install: async () => { log.push('install'); },
  };
  assert.deepEqual(await applyUpdate(info, p, () => {}), { ok: true });
  assert.deepEqual(log, ['install']);
});

test('falls back to ACTION_VIEW when INSTALL_PACKAGE is refused', async () => {
  const log: string[] = [];
  const p: UpdatePlatform = {
    ...mk(bytes, log),
    install: async () => { throw new Error('refused'); },
    installView: async () => { log.push('view'); },
  };
  assert.deepEqual(await applyUpdate(info, p, () => {}), { ok: true });
  assert.deepEqual(log, ['dl', 'view']);
});

test('reports install only after both install paths fail', async () => {
  const p: UpdatePlatform = {
    ...mk(bytes),
    install: async () => { throw new Error('refused'); },
    installView: async () => { throw new Error('refused2'); },
  };
  assert.deepEqual(await applyUpdate(info, p, () => {}), { ok: false, reason: 'install' });
});
