do $migration$
declare
  original text := pg_get_functiondef('public.olt_score_gate(uuid,uuid,text,text,integer)'::regprocedure);
begin
  if strpos(original,'p.binding=fingerprint')>0 then
    execute replace(original,'p.binding=fingerprint','p.binding=olt_score_gate.fingerprint');
  elsif strpos(original,'p.binding=olt_score_gate.fingerprint')=0 then
    raise exception 'Unexpected score gate definition';
  end if;
end $migration$;
