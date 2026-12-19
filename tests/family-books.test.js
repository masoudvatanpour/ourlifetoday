import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sections } from '../src/lib/apps.js';
import { returnRoute } from '../src/lib/returnRoute.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('family shelf uses sign-in and a safe OAuth return route',()=>{
  assert.equal(returnRoute('/family-books'),'/family-books');
  assert.equal(returnRoute('/family-books/'),'/family-books');
  assert.equal(returnRoute('/family-books/../../other'),'/apps/');
  assert.ok(sections.find(section=>section.title==='My apps').apps.some(app=>app.href==='/family-books'));
  assert.ok(!sections.find(section=>section.title==='Public').apps.some(app=>app.href==='/family-books'));
  const app=read('src/App.jsx');
  assert.match(app,/<Route path="\/family-books" element=\{<Session page="family-books" \/>\}/);
  assert.ok(app.indexOf('if (!supabaseUser)')<app.indexOf("if (page === 'family-books')"));
  assert.match(app,/<FamilyBooks key=\{supabaseUser.id\}/);
  assert.match(read('public/stories/index.html'),/href="\/family-books"/);
});
test('owner-only read and delete, no anonymous permissions, private art MIME whitelist',()=>{
  const sql=read('supabase/migrations/20261219193853_private_family_storybooks.sql');
  for(const table of ['family_storybooks','family_storybook_art']) assert.ok(sql.includes('alter table public.'+table+' enable row level security'));
  assert.match(sql,/revoke all .* from public, anon, authenticated/);
  assert.equal([...sql.matchAll(/using \(\(select auth.uid\(\)\) = owner_id\)/g)].length,3);
  assert.match(sql,/foreign key \(book_id, owner_id\) references public.family_storybooks\(id, owner_id\) on delete cascade/);
  const reader=read('src/pages/FamilyBooks.jsx');
  assert.doesNotMatch(reader,/localStorage|sessionStorage|indexedDB|dangerouslySetInnerHTML/);
  assert.match(reader,/\.eq\('book_id',book.id\)\.eq\('page_index',page\)/);
  assert.match(reader,/safeImage\(data\?\.image_data\)/);
});
