import test from 'node:test';
import assert from 'node:assert/strict';
import { t, type StringKey } from './strings.ts';

test('every key has text in both languages', () => {
  const keys: StringKey[] = ['appName', 'home', 'log', 'calendar', 'settings', 'serviceStart', 'serviceEnd', 'stayDays', 'leaveDays', 'save', 'stay', 'leave'];
  for (const k of keys) {
    assert.ok(t('ar', k).length > 0);
    assert.ok(t('en', k).length > 0);
  }
  assert.equal(t('en', 'stay'), 'Stay');
});
