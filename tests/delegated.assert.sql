do $$
declare
 u uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); gid uuid; r jsonb;
begin
 insert into fixture.studio_access values(u,'owner'),(b,'builder');
 insert into fixture.workout_settings values(u,true);
 insert into fixture.workout_feed values(1,jsonb_build_object('days',jsonb_build_array(jsonb_build_object(
 'date',(now() at time zone 'America/Los_Angeles')::date,'parts',jsonb_build_array(jsonb_build_object('kind','Test','internal','omit','movements',jsonb_build_array(jsonb_build_object('name','Lift','private','omit','scaled',jsonb_build_object('total','3')))))))),now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 begin
   perform fixture.olt_client_grants('list');
   raise exception 'builder got access';
 exception when others then if sqlerrm <> 'Owner required' then raise; end if; end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 for i in 1..2 loop
   perform fixture.olt_client_grants('approve',null,array['today'],repeat('x',43),repeat('f',64));
   assert not fixture.olt_exchange('authorization_code',repeat('f',64),'wrong','a','r');
   assert fixture.olt_exchange('authorization_code',repeat('f',64),repeat('x',43),'a','r');
   assert not fixture.olt_exchange('authorization_code',repeat('f',64),repeat('x',43),'a','r');
   assert fixture.olt_delegated_read('a','discover',0)->'scopes'='["today"]'::jsonb;
   assert fixture.olt_delegated_read('a','shopping',0)->>'status'='denied';
   assert fixture.olt_delegated_read('a','today',0)#>>'{items,0,parts,0,kind}'='Test';
   assert fixture.olt_delegated_read('a','today',0)::text not like '%omit%';
   assert fixture.olt_delegated_read('a','today',0)#>>'{items,0,parts,0,movements,0,scaled,total}'='3';
   update fixture.workout_settings set enabled=false;
   assert fixture.olt_delegated_read('a','today',0)->'items'='[]'::jsonb;
   update fixture.workout_settings set enabled=true;
   update agent_private.client_grants set access_until=now()-interval '1 second';
   assert fixture.olt_delegated_read('a','today',0) is null;
   assert fixture.olt_exchange('refresh_token','r',null,'a2','r2');
   assert fixture.olt_delegated_read('a','today',0) is null;
   assert fixture.olt_delegated_read('a2','today',0) is not null;
   gid:=(fixture.olt_client_grants('list')->0->>'id')::uuid;
   update agent_private.client_grants set minute_calls=30;
   assert fixture.olt_delegated_read('a2','today',0)->>'status'='limited';
   if i=1 then
     assert not fixture.olt_exchange('refresh_token','r',null,'bad','bad');
   else perform fixture.olt_client_grants('revoke',gid); end if;
   assert fixture.olt_delegated_read('a2','today',0) is null;
   assert not fixture.olt_exchange('refresh_token','r2',null,'bad','bad');
 end loop;
end $$;
select 'passed' as verification;
