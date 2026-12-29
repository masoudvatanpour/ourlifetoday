import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Admin CLI is owner-only preset commands with workflow',async()=>{
  const page=await readFile(new URL('../src/pages/Connections.jsx',import.meta.url),'utf8');
  assert.match(page,/owner \? <>[\s\S]*<AdminCli\/>/);
  const ui=await readFile(new URL('../src/components/AdminCli.jsx',import.meta.url),'utf8');
  assert.match(ui,/Admin CLI/);
  assert.match(ui,/deploy-pushpress/);
  assert.doesNotMatch(ui,/SUPABASE_ACCESS_TOKEN.*=|service_role|eyJ/);
  const wf=await readFile(new URL('../.github/workflows/admin-cli.yml',import.meta.url),'utf8');
  assert.match(wf,/workflow_dispatch/);
  assert.match(wf,/github\.actor == github\.repository_owner/);
  assert.match(wf,/supabase functions deploy olt-pushpress/);
  assert.match(wf,/secrets\.SUPABASE_ACCESS_TOKEN/);
});
