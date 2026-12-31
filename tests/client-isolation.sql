-- A second registration exists only in the disposable Postgres fixture.
do $$
declare
  owner uuid:=gen_random_uuid();
  other text:='https://second.example/client';
  gid uuid;
begin
  insert into fixture.studio_access values(owner,'owner');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner,'app_metadata',jsonb_build_object('provider','google'))::text,true);
  begin
    perform fixture.olt_client_grants('approve',null,array['today'],repeat('z',43),repeat('1',64),other);
    raise exception 'unregistered client accepted';
  exception when check_violation then null; end;
  alter table agent_private.client_grants drop constraint client_grants_client_id_check;
  perform fixture.olt_client_grants('approve',null,array['today'],repeat('x',43),repeat('1',64));
  perform fixture.olt_client_grants('approve',null,array['shopping'],repeat('y',43),repeat('2',64),other);
  assert not fixture.olt_exchange('authorization_code',repeat('1',64),repeat('x',43),'a','r',other);
  assert fixture.olt_exchange('authorization_code',repeat('1',64),repeat('x',43),'a','r');
  assert fixture.olt_exchange('authorization_code',repeat('2',64),repeat('y',43),'b','s',other);
  assert jsonb_array_length(fixture.olt_client_grants('list'))=1;
  assert fixture.olt_client_grants('list',requested_client=>other)->0->'scopes'='["shopping"]'::jsonb;
  gid:=(fixture.olt_client_grants('list')->0->>'id')::uuid;
  begin
    perform fixture.olt_client_grants('revoke',gid,requested_client=>other);
    raise exception 'wrong client revoked grant';
  exception when others then if sqlerrm <> 'Connection changed' then raise; end if; end;
  assert not fixture.olt_exchange('refresh_token','r',null,'bad','bad',other);
  assert fixture.olt_exchange('refresh_token','r',null,'a2','r2');
  assert not fixture.olt_exchange('refresh_token','r',null,'bad','bad',other);
  assert fixture.olt_delegated_read('a2','discover',0)->'scopes'='["today"]'::jsonb;
  perform fixture.olt_client_grants('revoke',gid);
  assert fixture.olt_exchange('refresh_token','s',null,'b2','s2',other);
end $$;
