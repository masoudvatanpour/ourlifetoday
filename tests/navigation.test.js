import test from 'node:test';
import assert from 'node:assert/strict';
import { appName, canonicalPath, clearReturn, familyPaths, isFamilyRoute, loginDestination, loginPath, pendingReturn, rememberReturn, returnRoute, studioPaths } from '../src/lib/returnRoute.js';
import { sections, workouts } from '../src/lib/apps.js';

test('every known private destination survives a login URL reload', () => {
  const paths = [...familyPaths, ...studioPaths, ...sections[1].apps.map(a => a.href), workouts.href,
    '/admin/connections', '/rentals/properties', '/rentals/properties/01234567-89ab-cdef-0123-456789abcdef', '/rentals/maintenance', '/studio/12'];
  for (const path of paths) {
    assert.equal(loginDestination(new URL(loginPath(path), 'https://example.test').search), path, path);
    assert.ok(appName(path), path);
  }
  assert.equal(isFamilyRoute('/parent/reminders'), false);
  assert.equal(isFamilyRoute('/parent/report/'), true);
});

test('legacy paths normalize and malformed or external targets cannot redirect', () => {
  for (const [old, current] of [['/admin/token-generator','/admin/connections'],['/studio/connections','/admin/connections'],['/parent/login','/parent'],['/pin/123','/goals'],['/family-books/','/studio/family-books'],['/workout','/workout/'],['/rentals/','/rentals']]) {
    assert.equal(canonicalPath(old), current);
  }
  for (const path of [null, {}, '/GOALS','//evil.test', '/\\evil.test', '/%2f%2fevil.test', '/rentals/..', '/rentals/properties/nope', '/studio/100', '/studio/unknown', '/parent?x=1', '/goals#bad', 'https://evil.test']) {
    assert.equal(returnRoute(path), '/apps/');
  }
});

test('OAuth return is short-lived, local-only and safely removable', () => {
  const values = new Map();
  const storage = {getItem: k=>values.get(k), setItem:(k,v)=>values.set(k,v), removeItem:k=>values.delete(k)};
  rememberReturn(storage, '/parent/school', 1000);
  assert.equal(pendingReturn(storage, 2000), '/parent/school');
  assert.equal(pendingReturn(storage, 1000 + 15 * 60000 + 1), null);
  assert.equal(pendingReturn(storage, 999), null);
  rememberReturn(storage, '//evil.test', 1000);
  assert.equal(pendingReturn(storage, 1000), '/apps/');
  clearReturn(storage);
  assert.equal(pendingReturn(storage, 1000), null);
  values.set('olt_return','corrupt');
  assert.equal(pendingReturn(storage, 1000), null);
  const blocked = {getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
  assert.doesNotThrow(() => rememberReturn(blocked, '/goals'));
  assert.equal(pendingReturn(blocked), null);
  assert.doesNotThrow(() => clearReturn(blocked));
});
