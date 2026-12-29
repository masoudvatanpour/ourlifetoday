-- Trusted connector only. Keep a short undo history, never card numbers or email bodies.
alter table public.library_tracker_items add column changed_at timestamptz;
alter table public.library_tracker_items alter column changed_at set default now();
create function agent_private.library_touch() returns trigger language plpgsql set search_path='' as $$
begin new.changed_at:=clock_timestamp(); return new; end $$;
create trigger library_touch before update on public.library_tracker_items for each row execute function agent_private.library_touch();

create table agent_private.library_notice_log (
 owner_id uuid references auth.users(id) on delete cascade,
 notice text, item_key text, received timestamptz not null, action text not null,
 previous_item jsonb, primary key(owner_id,notice,item_key)
);
alter table agent_private.library_notice_log enable row level security;
revoke all on agent_private.library_notice_log from public,anon,authenticated,service_role;

create function agent_private.library_notice(person uuid,msg text,ts timestamptz,kind text,book text,due date default null)
returns text language plpgsql security invoker set search_path='' as $$
declare
 k text:=lower(btrim(book));
 r public.library_tracker_items%rowtype;
 n integer;
begin
 if person is null or msg is null or msg !~ '^[a-f0-9]{12,32}$' or ts is null or ts not between now()-interval '7 days' and now()+interval '5 minutes'
 or k is null or length(k) not between 1 and 200 or kind is null or kind not in ('checkin','expired','checkout','renew','ready')
 or (kind in ('checkout','renew','ready') and (due is null or due < (ts at time zone 'America/Los_Angeles')::date)) then return 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended(person::text,19));
 if exists(select from agent_private.library_notice_log where owner_id=person and notice=msg and item_key=k) then return 'duplicate'; end if;
 if exists(select from agent_private.library_notice_log where owner_id=person and item_key=k and received>=ts) then return 'stale'; end if;
 select count(*) into n from public.library_tracker_items where owner_id=person and account_label='Family' and lower(btrim(title))=k;
 if n>1 then return 'review'; end if;
 select * into r from public.library_tracker_items where owner_id=person and account_label='Family' and lower(btrim(title))=k for update;
 if r.changed_at>ts then return 'review'; end if;
 if r.id is null and kind not in ('checkout','ready') then return 'unmatched'; end if;
 if r.id is not null and (case kind when 'checkin' then r.status<>'loan'
 when 'expired' then r.status<>'ready' when 'renew' then r.status<>'loan' or due<r.deadline
 when 'ready' then r.status not in ('waiting','ready') else r.status<>'ready' end) then return 'review'; end if;
 insert into agent_private.library_notice_log values(person,msg,k,ts,kind,to_jsonb(r));
 if kind in ('expired','checkin') then
   delete from public.library_tracker_items where owner_id=person and id=r.id;
 elsif r.id is null then
   insert into public.library_tracker_items(owner_id,title,account_label,status,deadline)
   values(person,btrim(book),'Family',case when kind='ready' then 'ready' else 'loan' end,due);
 else
   update public.library_tracker_items set status=case when kind='ready' then 'ready' else 'loan' end,
    deadline=due,queue_position=null,pickup_branch=case when kind='ready' then pickup_branch end
    where owner_id=person and id=r.id;
 end if;
 return 'applied';
end $$;
revoke all on function agent_private.library_notice(uuid,text,timestamptz,text,text,date) from public,anon,authenticated,service_role;
select cron.schedule('library-notice-retention','34 9 * * *',$job$delete from agent_private.library_notice_log where received<now()-interval '30 days'$job$);
