import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expiryStatus, EXPIRY_WARNING_MS, connectionFields } from '../src/lib/connectionStatus.js';

test('connection expiry status never implies worker health',()=>{
  const now=Date.parse('2026-01-01T00:00:00Z');
  assert.equal(expiryStatus(new Date(now+EXPIRY_WARNING_MS+1).toISOString(),now).text,'Valid pairing');
  assert.equal(expiryStatus(new Date(now+EXPIRY_WARNING_MS).toISOString(),now).text,'Expires soon');
  assert.equal(expiryStatus(new Date(now).toISOString(),now).text,'Expired');
  assert.equal(expiryStatus(null,now).text,'Expiry unknown');
  assert.equal(expiryStatus('bad timestamp',now).text,'Expiry unknown');
});

test('connection center requests only allowed metadata and exact revocation targets',()=>{
  assert.equal(connectionFields.entries,'id,label,scopes,expires_at');
  for(const fields of Object.values(connectionFields))assert.doesNotMatch(fields,/fingerprint|token|secret/);
  const body=readFileSync('src/components/IntegrationOverview.jsx','utf8');
  assert.match(body,/select\('user_id'\).*maybeSingle/);
  assert.match(body,/select\('created_at'\)/);
  assert.doesNotMatch(body,/select\(['"]\*['"]\)/);
  assert.match(body,/delete\(\)\.eq\('id',connection\.id\)\.select\('id'\)/);
  assert.match(body,/eq\('expires_at',connection\.expires_at\)/);
  assert.match(body,/args:\{account:accountId,connection:connection\.id\}/);
  assert.match(body,/Last activity: not recorded/);
  assert.match(body,/Worker heartbeat not tracked/);
});
