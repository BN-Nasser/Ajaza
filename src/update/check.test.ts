import test from 'node:test';
import assert from 'node:assert/strict';
import { parseManifest, fetchUpdate, fetchLatest, freshManifestUrl } from './check.ts';

const good = { versionCode: 2, versionName: '0.2.0', apkUrl: 'https://github.com/BN-Nasser/Ajaza/releases/download/v0.2.0/ajaza.apk' };

test('accepts a well-formed manifest', () => assert.deepEqual(parseManifest(good)?.versionCode, 2));
test('rejects other download hosts and bad shapes', () => {
  assert.equal(parseManifest({ ...good, apkUrl: 'https://evil.example/ajaza.apk' }), null);
  assert.equal(parseManifest({ ...good, versionCode: 'x' }), null);
  assert.equal(parseManifest(null), null);
});
test('fetchUpdate reports only newer versions and survives failures', async () => {
  const ok = (v: unknown) => async () => ({ ok: true, json: async () => v });
  assert.ok(await fetchUpdate('u', 1, ok(good)));
  assert.equal(await fetchUpdate('u', 2, ok(good)), null);
  assert.equal(await fetchUpdate('u', 1, async () => { throw new Error('offline'); }), null);
  assert.equal(await fetchUpdate('u', 1, async () => ({ ok: false, json: async () => good })), null);
});

test('fetchLatest returns the manifest even when it is not newer, and null on failure', async () => {
  const good = { ok: true, json: async () => ({ versionCode: 3, versionName: '0.1.2', apkUrl: 'https://github.com/BN-Nasser/Ajaza/releases/download/v0.1.2/a.apk' }) };
  assert.equal((await fetchLatest('u', async () => good))?.versionCode, 3);
  assert.equal(await fetchLatest('u', async () => { throw new Error('x'); }), null);
  assert.equal(await fetchLatest('u', async () => ({ ok: false, json: async () => ({}) })), null);
});

test('the manifest is fetched as a fresh URL, so a cached copy cannot answer for a newer release', async () => {
  assert.match(freshManifestUrl('https://x/latest.json', 123), /\?t=123$/);
  assert.match(freshManifestUrl('https://x/latest.json?a=1', 123), /&t=123$/);
  let seen = '';
  const body = { versionCode: 3, versionName: '0.1.2', apkUrl: 'https://github.com/BN-Nasser/Ajaza/releases/download/v0.1.2/a.apk' };
  await fetchLatest('https://x/latest.json', async (u) => {
    seen = u;
    return { ok: true, json: async () => body };
  });
  assert.match(seen, /\?t=\d+$/);
});

test('the same version is not an update', async () => {
  const body = { versionCode: 45, versionName: '0.8.5', apkUrl: 'https://github.com/BN-Nasser/Ajaza/releases/download/v0.8.5/a.apk' };
  assert.equal(await fetchUpdate('u', 45, async () => ({ ok: true, json: async () => body })), null);
  assert.equal(await fetchUpdate('u', 46, async () => ({ ok: true, json: async () => body })), null);
});
