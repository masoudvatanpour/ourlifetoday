-- Display names are metadata only; renaming never changes a credential.
begin;
alter table public.studio_mcp add column label text not null default 'MCP client'
  check (length(btrim(label)) between 1 and 80 and label = btrim(label));
grant select(label), insert(label), update(label) on public.studio_mcp to authenticated;
grant update(label) on public.entry_connections to authenticated;
commit;
