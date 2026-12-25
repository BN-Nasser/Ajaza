import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldOfferUpdate } from './offer.ts';

test('a newer published build is offered on the home screen', () => {
  assert.equal(shouldOfferUpdate('available', 51, undefined), true);
  assert.equal(shouldOfferUpdate('available', 51, 50), true);
});

test('the same build is not offered twice', () => {
  assert.equal(shouldOfferUpdate('available', 51, 51), false);
  assert.equal(shouldOfferUpdate('available', 51, 52), false);
});

test('nothing is offered when there is nothing to install', () => {
  assert.equal(shouldOfferUpdate('uptodate', 51, undefined), false);
  assert.equal(shouldOfferUpdate('idle', 51, undefined), false);
  assert.equal(shouldOfferUpdate('checking', 51, undefined), false);
  assert.equal(shouldOfferUpdate('error', 51, undefined), false);
  assert.equal(shouldOfferUpdate('available', null, undefined), false);
});
