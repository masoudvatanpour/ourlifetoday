import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addReward, getRewards, replaceSnapshot, stableRewardId } from '../src/lib/storage.js';

test('local daily stars and weekly trophies reuse the stable server reward IDs', () => {
  replaceSnapshot();
  const star = { kidId: 'kid-a', type: 'star', icon: '⭐', name: 'Daily Star', forDate: '2026-12-24', reason: 'Completed all goals' };
  const trophy = { kidId: 'kid-a', type: 'trophy', icon: '🏆', name: 'Weekly Trophy', forWeek: '2026-12-21', reason: 'Completed 5/5 days' };
  assert.equal(stableRewardId(star), 'reward:kid-a:star:2026-12-24');
  assert.equal(stableRewardId(trophy), 'reward:kid-a:trophy:2026-12-21');
  const first = addReward(star);
  const again = addReward(star);
  assert.equal(first.id, 'reward:kid-a:star:2026-12-24');
  assert.equal(again.id, first.id);
  assert.equal(getRewards('kid-a').length, 1);
  const weekly = addReward(trophy);
  assert.equal(weekly.id, 'reward:kid-a:trophy:2026-12-21');
  const custom = addReward({ kidId: 'kid-a', type: 'custom', name: 'Bonus' });
  assert.notEqual(custom.id, weekly.id);
  assert.equal(getRewards('kid-a').length, 3);
});

test('schema.sql defines goal_logs.status used by claim, approve and skip', () => {
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /status text not null default 'approved'/);
  assert.match(sql, /goal_logs_status_check check \(status in \('claimed', 'approved', 'skipped'\)\)/);
});
