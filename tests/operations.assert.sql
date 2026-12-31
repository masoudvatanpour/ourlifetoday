-- Synthetic sources only. The second registration is enabled in client-isolation.sql.
create table fixture.personal_reminders(owner_id uuid,title text,due_date date);
create table fixture.studio_list(owner_id uuid,title text,checked boolean default false);
create table fixture.rental_properties(id uuid primary key,owner_id uuid,address text,status text,lease_start date,
 lease_end date,monthly_rent numeric,tenant_name text default 'PRIVATE');
create table fixture.rental_entries(owner_id uuid,property_id uuid,kind text,title text,date date,priority text,amount numeric);
create table fixture.workout_reservations(owner_id uuid,session_date date,status text,session_start timestamptz,session_end timestamptz,
 skipped_at timestamptz,withdraw_state text,auto_logged boolean,correction_needed boolean,updated_at timestamptz,id uuid);
create table fixture.workout_result_logs(owner_id uuid,session_date date,status text,created_at timestamptz,id uuid);
do $$
declare
 u uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); property uuid:=gen_random_uuid(); foreign_id uuid:=gen_random_uuid();
 app text:='https://chatgpt.com/oauth/client.json'; other text:='https://second.example/client';
 r jsonb; gid uuid; a jsonb:=jsonb_build_object('title','Test','date','2026-12-04','property_id',property);
begin
 assert not has_function_privilege('authenticated','fixture.olt_delegated_call(text,text,integer,jsonb)','execute');
 assert not has_function_privilege('anon','fixture.olt_exchange_v2(text,text,text,text,text,text,boolean)','execute');
 assert not has_function_privilege('authenticated','agent_private.mcp_append(uuid,text,text,jsonb)','execute');
 insert into fixture.studio_access values (u,'owner'),(outsider,'owner');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 perform fixture.olt_client_grants('approve',null,array['get_workout','get_workout_status','add_reminder','add_shopping_item',
  'list_properties','rental_summary','add_rental_reminder','add_expense'],repeat('q',43),repeat('3',64));
 assert fixture.olt_exchange_v2('authorization_code',repeat('3',64),repeat('q',43),'t','rt',app,false)='invalid_scope';
 assert fixture.olt_exchange_v2('authorization_code',repeat('3',64),repeat('q',43),'t','rt',app,true)='olt.read olt.add';
 assert fixture.olt_exchange_v2('refresh_token','rt',null,'new-t','new-rt',app,null)='olt.read olt.add';
 assert fixture.olt_delegated_call('t','add_reminder',0,'{"title":"No"}') is null;
 perform fixture.olt_client_grants('approve',null,array['add_reminder'],repeat('q',43),repeat('4',64),other);
 assert fixture.olt_exchange_v2('authorization_code',repeat('4',64),repeat('q',43),'other-t','other-rt',other,true)='olt.read olt.add';
 assert fixture.olt_delegated_call('other-t','reminders',0,'{}')->>'status'='denied';
 assert fixture.olt_delegated_call('new-t','add_reminder',0,'{"title":"Test","source_ref":"event:42"}')->>'status'='added';
 assert fixture.olt_delegated_call('other-t','add_reminder',0,'{"title":"Test","source_ref":"event:42"}')->>'status'='already_added';
 assert fixture.olt_delegated_call('other-t','add_reminder',0,'{"title":" test " }')->>'status'='already_added';
 assert fixture.olt_delegated_call('other-t','add_reminder',0,'{"title":"Changed","source_ref":"event:42"}')->>'status'='source_conflict';
 assert (select count(*) from fixture.personal_reminders)=1;
 assert fixture.olt_delegated_call('new-t','add_shopping_item',0,'{"title":"Bread"}')->>'status'='added';
 assert (select count(*) from fixture.studio_list where owner_id=u and not checked)=1;
 insert into fixture.rental_properties values(property,u,'Unit A','leased',null,null,1000),
 (gen_random_uuid(),u,'Unit B','vacant',null,null,2000),(foreign_id,outsider,'PRIVATE','leased',null,null,8000);
 r:=fixture.olt_delegated_call('new-t','list_properties',0,'{}');
 assert jsonb_array_length(r->'items')=2 and r::text not like '%PRIVATE%';
 assert fixture.olt_delegated_call('new-t','add_rental_reminder',0,a)->>'status'='added';
 assert fixture.olt_delegated_call('new-t','add_expense',0,a||jsonb_build_object('property_id',foreign_id,'amount',25))->>'status'='invalid_target';
 assert fixture.olt_delegated_call('new-t','add_expense',0,a||'{"amount":12.34}'::jsonb)->>'status'='added';
 insert into fixture.rental_entries values(u,property,'Maintenance','Test','2026-12-02','medium',10),
 (u,property,'Income','Test','2026-12-01','medium',990),(u,property,'Income','Test','2027-01-01','medium',200);
 r:=fixture.olt_delegated_call('new-t','rental_summary',0,'{"month":"2026-12"}')->'items'->0;
 assert r->>'property_count'='2' and r->>'configured_monthly_rent'='3000' and r->>'expected_rent_estimate'='1000';
 assert (r->>'recorded_net')::numeric=967.66;
 assert fixture.olt_delegated_call('new-t','rental_summary',0,jsonb_build_object('month','2026-12','property_id',foreign_id))->>'status'='invalid_target';
 insert into fixture.workout_settings values(u,true);
 update fixture.workout_feed set payload='{"days":[],"history":[{"date":"2026-12-04","parts":[{"name":"Row","secret":"PRIVATE"}]}]}';
 r:=fixture.olt_delegated_call('new-t','get_workout',0,'{"date":"2026-12-04"}');
 assert r#>>'{items,0,parts,0,name}'='Row' and r::text not like '%PRIVATE%';
 insert into fixture.workout_reservations(owner_id,session_date,status) values(u,'2026-12-04','waitlisted'),(outsider,'2026-12-04','booked');
 insert into fixture.workout_result_logs(owner_id,session_date,status) values(u,'2026-12-04','pending');
 r:=fixture.olt_delegated_call('new-t','get_workout_status',0,'{"date":"2026-12-04"}')->'items'->0;
 assert r->>'reservation'='waitlisted' and r->>'result'='pending';
 assert (select count(*) from agent_private.mcp_activity where owner_id=u and client_id=app and outcome='added')=4;
 insert into agent_private.mcp_activity(owner_id,client_id,operation,outcome) select u,app,'add_reminder','added' from generate_series(1,56);
 assert fixture.olt_delegated_call('new-t','add_reminder',0,'{"title":"Limited"}')->>'status'='daily_limit';
 assert fixture.olt_delegated_call('other-t','add_reminder',0,'{"title":"Allowed"}')->>'status'='added';
 gid:=(fixture.olt_client_grants('list')->0->>'id')::uuid;
 perform fixture.olt_client_grants('revoke',gid);
 assert fixture.olt_delegated_call('new-t','add_shopping_item',0,'{"title":"No"}') is null;
end $$;
