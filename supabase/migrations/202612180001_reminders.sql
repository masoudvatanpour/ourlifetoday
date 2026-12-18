-- Reminders app: Muse's tracked items, synced by a paired worker.
-- The repository is public, so reminder data lives only here, behind RLS.
-- Read: signed-in owner only. Write: paired worker only, via the
-- security-definer RPC below, authenticated by the same fingerprint
-- pairing as the agent bridge (app = 'reminders', 30-day expiry).
-- Run once in the Supabase SQL Editor, after 202612170001_agent_bridge.sql.

do $$
declare con text;
begin
  select conname into con from pg_constraint
   where conrelid = 'agent_private.connections'::regclass and contype = 'c'
     and pg_get_constraintdef(oid) like '%directory%';
  if con is not null then
    execute format('alter table agent_private.connections drop constraint %I', con);
  end if;
end $$;
alter table agent_private.connections
  add constraint connections_app_check check (app in ('directory', 'workout', 'reminders'));

create table public.reminders (
  owner_id uuid not null references auth.users on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,127}$'),
  title text not null check (length(title) <= 200 and btrim(title) <> ''),
  state text not null default '' check (length(state) <= 500),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'active' check (status in ('active', 'completed')),
  attention text not null default 'upcoming'
    check (attention in ('waiting', 'upcoming', 'done')),
  due_date date,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (owner_id, slug)
);
create index reminders_owner on public.reminders (owner_id, status, sort_order);
alter table public.reminders enable row level security;
revoke all on public.reminders from public, anon, authenticated;
grant select (slug, title, state, detail, status, attention, due_date, sort_order, updated_at)
  on public.reminders to authenticated;
create policy own_reminders on public.reminders for select to authenticated
  using (owner_id = (select auth.uid()));

-- Full-replace sync: the worker sends the complete current list; rows not
-- in the list are deleted. The worker never supplies an owner — it is
-- derived from the paired connection matched by token fingerprint.
create function agent_private.reminders_sync(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers', true)::jsonb->>'x-agent-token';
  c agent_private.connections;
  items jsonb := args->'items';
  n integer;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token, 'UTF8')), 'hex')
      and app = 'reminders' and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 100 then
    raise exception 'invalid items';
  end if;

  delete from public.reminders r
   where r.owner_id = c.owner_id
     and not exists (select 1 from jsonb_array_elements(items) i where i->>'slug' = r.slug);

  insert into public.reminders
    (owner_id, slug, title, state, detail, status, attention, due_date, sort_order, updated_at)
  select c.owner_id, i->>'slug', i->>'title', coalesce(i->>'state', ''),
         coalesce(i->>'detail', ''), coalesce(i->>'status', 'active'),
         coalesce(i->>'attention', 'upcoming'),
         nullif(i->>'due_date', '')::date,
         coalesce((i->>'sort_order')::integer, 0), now()
    from jsonb_array_elements(items) i
  on conflict (owner_id, slug) do update set
    title = excluded.title, state = excluded.state, detail = excluded.detail,
    status = excluded.status, attention = excluded.attention,
    due_date = excluded.due_date, sort_order = excluded.sort_order,
    updated_at = now();
  get diagnostics n = row_count;
  return jsonb_build_object('synced', n);
end $$;
revoke all on function agent_private.reminders_sync from public, anon, authenticated;
grant execute on function agent_private.reminders_sync to anon;

create function public.reminders_sync(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.reminders_sync(args)
$$;
revoke all on function public.reminders_sync from public, anon, authenticated;
grant execute on function public.reminders_sync to anon;
