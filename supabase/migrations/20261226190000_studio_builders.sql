begin;
-- This installation has exactly one provisioned Studio owner. Never infer
-- ownership on a multi-member install or for future inserts.
do $$ begin
  if (select count(*) from public.studio_access) <> 1 then
    raise exception 'Verify the existing Studio owner before migrating';
  end if;
end $$;
alter table public.studio_access add column studio_role text not null default 'builder'
  check (studio_role in ('owner','builder'));
update public.studio_access set studio_role='owner';
create unique index studio_single_owner on public.studio_access(studio_role) where studio_role='owner';
create unique index studio_distinct_keys on public.studio_access(package_key);

-- Only encrypted copies chosen by the owner. No access to the original key.
create table public.studio_copies (
  user_id uuid references public.studio_access(user_id) on delete cascade,
  file_id text check (file_id ~ '^(catalog|[1-9][0-9]?)$'),
  ciphertext text not null check (octet_length(ciphertext) between 40 and 20000000),
  primary key(user_id,file_id)
);
alter table public.studio_copies enable row level security;
revoke all on public.studio_copies from public,anon,authenticated;
grant select on public.studio_copies to authenticated;
create policy own_copies on public.studio_copies for select to authenticated
  using (user_id=(select auth.uid()) and exists (
    select from public.studio_access s where s.user_id=studio_copies.user_id and s.studio_role='builder'));

-- Worker tokens for workout can publish global feed/schedule data.
create function agent_private.guard_workout_pairing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.app='workout' and not exists(select from public.studio_access
    where user_id=new.owner_id and studio_role='owner') then
    raise exception 'Owner required for gym sync';
  end if;
  return new;
end $$;
revoke all on function agent_private.guard_workout_pairing() from public,anon,authenticated;
create trigger guard_workout_pairing before insert or update of app,owner_id
  on agent_private.connections for each row execute function agent_private.guard_workout_pairing();

create function agent_private.studio_team(action text, actor uuid, details jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from actor
    or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
    or auth.jwt()->>'client_id' is not null
    or not exists(select from public.studio_access where user_id=actor and studio_role='owner' for share)
  then raise exception 'Owner required'; end if;
  if action in ('grant','refresh') then
    select u.id into strict target from auth.users u
      where lower(u.email)=lower(btrim(details->>'email')) and u.email_confirmed_at is not null
        and u.raw_app_meta_data->>'provider'='google' and u.deleted_at is null;
    if jsonb_typeof(details->'files') is distinct from 'object'
       or not ((details->'files') ? 'catalog') then raise exception 'Missing catalog'; end if;
    if action='grant' then
      insert into public.studio_access(user_id,package_key,studio_role)
        values(target,details->>'key','builder');
    else
      update public.studio_access set package_key=details->>'key'
        where user_id=target and user_id=(details->>'id')::uuid and studio_role='builder';
      if not found then raise exception 'Membership changed'; end if;
      delete from public.studio_copies where user_id=target;
    end if;
    insert into public.studio_copies(user_id,file_id,ciphertext)
      select target,key,value from jsonb_each_text(details->'files');
  elsif action='revoke' then
    delete from public.studio_access where user_id=(details->>'id')::uuid and studio_role='builder';
    if not found then raise exception 'Membership changed'; end if;
  elsif action is distinct from 'list' then raise exception 'Invalid action';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,
    'apps',(select jsonb_agg(file_id) from public.studio_copies where user_id=u.id and file_id<>'catalog'))
    order by u.email),'[]'::jsonb) from public.studio_access s join auth.users u on u.id=s.user_id
    where s.studio_role='builder');
end $$;
create function public.studio_team(action text, actor uuid, details jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select agent_private.studio_team(action,actor,details)
$$;
revoke all on function agent_private.studio_team(text,uuid,jsonb), public.studio_team(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function agent_private.studio_team(text,uuid,jsonb), public.studio_team(text,uuid,jsonb) to authenticated;
commit;
