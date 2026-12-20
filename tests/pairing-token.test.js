import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generatePairingToken } from '../src/lib/pairingToken.js';

test('token format and fingerprint match the agent bridge', async () => {
  const { token, fingerprint } = await generatePairingToken();
  assert.match(token, /^olt_[a-f0-9]{64}$/);
  assert.match(fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(fingerprint, createHash('sha256').update(token, 'utf8').digest('hex'));
  const second = await generatePairingToken();
  assert.notEqual(second.token, token);
});
