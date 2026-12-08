import test from 'node:test';
import assert from 'node:assert/strict';
import { actionSecondsRemaining } from '../ui/actionClock';

test('clock shows the last partial second, then zero without going negative', () => {
  assert.equal(actionSecondsRemaining(26_000, 1_000, 25), 25);
  assert.equal(actionSecondsRemaining(26_000, 25_999, 25), 1);
  assert.equal(actionSecondsRemaining(26_000, 26_000, 25), 0);
  assert.equal(actionSecondsRemaining(26_000, 26_250, 25), 0);
});

test('a reconnect uses the remaining time, never a fresh full window', () => {
  assert.equal(actionSecondsRemaining(26_000, 19_400, 25), 7);
  assert.equal(actionSecondsRemaining(26_000, 0, 25), 25);
});
