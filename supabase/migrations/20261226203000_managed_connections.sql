begin;
-- Additional write restrictions preserve existing account-scoped SELECTs.
do $$
declare relation text;
begin
  foreach relation in array array['entry_connections','studio_mcp','widget_connections'] loop
    execute format('create policy manager_insert on public.%I as restrictive for insert to authenticated
      with check (exists (select from public.studio_access where user_id=auth.uid() and studio_role=''owner''))',relation);
    execute format('create policy manager_update on public.%I as restrictive for update to authenticated
      using (exists (select from public.studio_access where user_id=auth.uid() and studio_role=''owner''))',relation);
    execute format('create policy manager_delete on public.%I as restrictive for delete to authenticated
      using (exists (select from public.studio_access where user_id=auth.uid() and studio_role=''owner''))',relation);
  end loop;
end $$;

alter function agent_private.account(text,text,text,jsonb) rename to account_before_roles;
revoke all on function agent_private.account_before_roles(text,text,text,jsonb) from public,anon,authenticated,service_role;
create function agent_private.account(op text,target text,assistant text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if op in ('connect','disconnect') and not exists(
    select from public.studio_access where user_id=auth.uid() and studio_role='owner'
  ) then raise exception 'Super admin required'; end if;
  return agent_private.account_before_roles(op,target,assistant,args);
end $$;
revoke all on function agent_private.account(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function agent_private.account(text,text,text,jsonb) to authenticated;

-- Only the recipient supplies a fingerprint. No raw tokens are stored.
create table agent_private.connection_offers (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references public.studio_access(user_id) on delete cascade,
  issuer uuid not null references public.studio_access(user_id) on delete cascade,
  kind text not null check(kind in ('entries','mcp','widget','worker')),
  label text not null check(length(btrim(label)) between 1 and 80),
  scopes text[] not null check(cardinality(scopes)>0 and array_position(scopes,null) is null),
  until_at timestamptz not null default now()+interval '7 days'
);
alter table agent_private.connection_offers enable row level security;
revoke all on agent_private.connection_offers from public,anon,authenticated,service_role;

create function agent_private.managed_connections(operation text, member uuid, options jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  manager boolean;
  category text := options->>'kind';
  permissions text[];
  fp text := options->>'fingerprint';
  offer agent_private.connection_offers;
  ref uuid := (options->>'id')::uuid;
begin
  if actor is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
     or auth.jwt()->>'client_id' is not null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
  then raise exception 'Google account required'; end if;
  select studio_role='owner' into manager from public.studio_access where user_id=actor;
  if manager is null or (not manager and actor is distinct from member)
     or (not manager and operation not in ('list','activate'))
     or not exists(select from public.studio_access where user_id=member and studio_role='builder' for update)
  then raise exception 'Access denied'; end if;
  if operation='assign' and manager then
    permissions := array(select distinct jsonb_array_elements_text(options->'scopes'));
    if not (case category
      when 'entries' then permissions <@ array['reminders','goals','rentals']
      when 'mcp' then permissions <@ array['shopping','reminders','rentals','workouts','goals','history']
      when 'widget' then permissions <@ array['workout','reminders','library','counters']
      when 'worker' then cardinality(permissions)=1 and permissions <@ array['muse','codex']
      else false end) then raise exception 'Invalid scope'; end if;
    delete from agent_private.connection_offers where recipient=member and until_at<=now();
    if category in ('widget','mcp') and exists(
      select from agent_private.connection_offers where recipient=member and kind=category
      union all select from public.widget_connections where owner_id=member and category='widget'
      union all select from public.studio_mcp where owner_id=member and category='mcp'
    ) then raise exception 'Already assigned'; end if;
    if category='worker' and exists(
      select from agent_private.connections where owner_id=member and app='directory' and agent=permissions[1]
      union all select from agent_private.connection_offers where recipient=member and kind='worker' and scopes=permissions
    ) then raise exception 'Already assigned'; end if;
    insert into agent_private.connection_offers(recipient,issuer,kind,label,scopes)
      values(member,actor,category,btrim(options->>'label'),permissions);
  elsif operation='activate' and not manager then
    select * into offer from agent_private.connection_offers
      where recipient=actor and id=ref and until_at>now() for update;
    if not found or fp is null or fp !~ '^[a-f0-9]{64}$'
       or (options - 'id' - 'fingerprint') <> '{}'::jsonb then raise exception 'Invalid activation'; end if;
    if offer.kind='entries' then
      if 'rentals'=any(offer.scopes) and not exists(select from public.rental_owners where owner_id=actor)
        then raise exception 'Initialize rental portfolio first'; end if;
      insert into public.entry_connections(owner_id,label,scopes,fingerprint) values(actor,offer.label,offer.scopes,fp);
    elsif offer.kind='mcp' then
      insert into public.studio_mcp(owner_id,label,scopes,fingerprint) values(actor,offer.label,offer.scopes,fp);
    elsif offer.kind='widget' then
      insert into public.widget_connections(owner_id,scopes,fingerprint) values(actor,offer.scopes,fp);
    elsif offer.kind='worker' then
      insert into agent_private.connections(owner_id,app,agent,fingerprint,allow_actions)
        values(actor,'directory',offer.scopes[1],fp,false);
    end if;
    delete from agent_private.connection_offers where id=ref;
  elsif operation='revoke' and manager then
    if options->>'pending'='true' then
      delete from agent_private.connection_offers where recipient=member and id=ref;
    elsif category='entries' then
      delete from public.entry_connections where owner_id=member and id=ref;
    elsif category='widget' then
      delete from public.widget_connections where owner_id=member and owner_id=ref and expires_at=(options->>'expires')::timestamptz;
    elsif category='mcp' then
      delete from public.studio_mcp where owner_id=member and id=ref;
    elsif category='worker' then
      delete from agent_private.connections where owner_id=member and id=ref;
    else raise exception 'Unknown connection'; end if;
    if not found then raise exception 'Connection changed'; end if;
  elsif operation is distinct from 'list' then raise exception 'Invalid operation';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(item) order by item.kind,item.label),'[]'::jsonb)
    from (
      select id,kind,label,scopes,until_at as expires,true as pending from agent_private.connection_offers
        where recipient=member and until_at>now()
      union all select id,'entries',label,scopes,expires_at,false from public.entry_connections where owner_id=member
      union all select id,'mcp',label,scopes,expires_at,false from public.studio_mcp where owner_id=member
      union all select owner_id,'widget','iPhone widgets',scopes,expires_at,false from public.widget_connections where owner_id=member
      union all select id,'worker',initcap(agent),array[app],expires_at,false from agent_private.connections where owner_id=member
    ) item);
end $$;
create function public.managed_connections(operation text, member uuid, options jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select agent_private.managed_connections(operation,member,options)
$$;
revoke all on function public.managed_connections(text,uuid,jsonb),agent_private.managed_connections(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.managed_connections(text,uuid,jsonb),agent_private.managed_connections(text,uuid,jsonb) to authenticated;
commit;
