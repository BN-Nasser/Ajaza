import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldUseNative } from './choice.ts';

const sha = 'a'.repeat(64);

test('the native path is used only when the module is there and the hash is published', () => {
  assert.equal(shouldUseNative(true, sha), true);
  assert.equal(shouldUseNative(false, sha), false);
  assert.equal(shouldUseNative(true, undefined), false);
  assert.equal(shouldUseNative(true, 'not-a-hash'), false);
});

test('a bundle that lands before the APK carrying the module falls back instead of failing', () => {
  // This is the case that matters: an OTA update can reach a phone whose APK predates the
  // native updater. It must take the JavaScript path, slowly, rather than break updating.
  assert.equal(shouldUseNative(false, sha), false);
});
