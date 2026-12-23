-- Multiple independently revocable add-only credentials per Google account.
-- Preserve all existing credentials, expiry, quota counters and recent receipts.
begin;
alter table public.entry_connections
  add column id uuid not null default gen_random_uuid(),
  add column label text not null default 'AI client'
    check (length(btrim(label)) between 1 and 80 and label = btrim(label));

-- Move existing receipts to the new connection ID before removing owner uniqueness.
alter table agent_private.entry_receipts add column connection_id uuid;
update agent_private.entry_receipts r set connection_id=c.id
  from public.entry_connections c where c.owner_id=r.owner_id;
alter table agent_private.entry_receipts
  alter column connection_id set not null,
  drop constraint entry_receipts_owner_id_fkey,
  drop constraint entry_receipts_pkey,
  drop column owner_id,
  add primary key (connection_id,digest);

alter table public.entry_connections
  drop constraint entry_connections_pkey,
  add primary key (id);
create index entry_connections_owner_idx on public.entry_connections (owner_id);
alter table agent_private.entry_receipts
  add foreign key (connection_id) references public.entry_connections(id) on delete cascade;

-- The owner policy, fingerprint uniqueness and existing grants remain unchanged.
-- Neither the fingerprint nor owner ID is exposed to the client.
grant select (id,label), insert (label) on public.entry_connections to authenticated;

create or replace function agent_private.add_entry(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers', true)::jsonb->>'x-agent-token';
  c public.entry_connections;
  scope text := case op when 'reminder' then 'reminders' when 'goal' then 'goals'
    when 'rental_reminder' then 'rentals' when 'expense' then 'rentals' end;
  label text := btrim(args->>'title');
  target text := lower(btrim(args->>'target'));
  due date;
  cost numeric := 0;
  matches text[];
  utc_day date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from public.entry_connections
    where fingerprint = encode(sha256(convert_to(token, 'UTF8')), 'hex')
      and expires_at > now() and owner_id in (select user_id from public.studio_access) for update;
  if not found or scope is null or (scope = any(c.scopes)) is not true then raise exception 'unauthorized'; end if;
  if jsonb_typeof(args) is distinct from 'object' or octet_length(args::text)>2048
    or jsonb_typeof(args->'title') is distinct from 'string' or length(label) not between 1 and 200
    or (args - 'title' - 'target' - 'date' - 'amount') <> '{}'::jsonb
    or (scope <> 'reminders' and coalesce(length(target),0) not between 1 and 350)
    or (scope = 'reminders' and args ? 'target')
    or (op <> 'expense' and args ? 'amount')
    or (op = 'goal' and args ? 'date') then raise exception 'invalid fields'; end if;
  if args ? 'date' or scope='rentals' then
    if coalesce(args->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'date required'; end if;
    due := (args->>'date')::date;
  end if;
  if op='expense' then
    if coalesce(args->>'amount','') !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$' then raise exception 'invalid amount'; end if;
    cost := (args->>'amount')::numeric;
    if cost <= 0 then raise exception 'invalid amount'; end if;
  end if;
  if scope='rentals' then
    select array_agg(p.id::text) into matches from public.rental_properties p
      join public.rental_owners o on o.owner_id=p.owner_id
      where p.owner_id=c.owner_id and starts_with(lower(p.address),target) and length(target)>=4;
  elsif scope='goals' then
    select array_agg(k.id) into matches from public.kids k join public.families f on f.id=k.family_id
      where f.user_id=c.owner_id and lower(k.name)=target;
  end if;
  if scope <> 'reminders' and cardinality(matches) is distinct from 1 then
    return jsonb_build_object('status','need_unique_target');
  end if;


  insert into agent_private.entry_receipts(connection_id,digest)
    values (c.id,encode(sha256(convert_to(jsonb_build_array(op,lower(label),matches[1],due,cost)::text,'UTF8')),'hex'))
    on conflict (connection_id,digest) do update set created_at=now()
      where agent_private.entry_receipts.created_at < now()-interval '5 minutes';
  if not found then return jsonb_build_object('status','already_added'); end if;
  if c.day=utc_day and c.calls>=60 then raise exception 'daily limit'; end if;
  update public.entry_connections set day=utc_day,calls=case when day=utc_day then calls+1 else 1 end
    where id=c.id;
  if scope='reminders' then
    insert into public.personal_reminders(owner_id,title,due_date) values(c.owner_id,label,due);
  elsif scope='goals' then
    insert into public.goals(id,kid_id,title,"order")
      select gen_random_uuid()::text,matches[1],label,coalesce(max("order")+1,0)
      from public.goals where kid_id=matches[1];
  else
    insert into public.rental_entries(owner_id,property_id,kind,title,date,priority,amount)
      values(c.owner_id,matches[1]::uuid,case when op='expense' then 'Expense' else 'Reminder' end,label,due,'medium',cost);
  end if;
  return jsonb_build_object('status','added');
end $$;

commit;
