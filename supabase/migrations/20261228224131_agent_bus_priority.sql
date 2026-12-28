-- A user change should not wait behind tomorrow's automated schedule fill.
do $$
declare
 body text:=pg_get_functiondef('agent_private.agent_bus(text,jsonb)'::regprocedure);
 old_order text:='order by case when b.kind=''reserve'' and b.due<now()+interval ''1 day'' then 0 else 1 end,';
 new_order text:='order by case
      when b.kind=''reserve'' and exists(select from public.workout_reservations x
        where x.id=b.id and x.status in (''cancel_requested'',''skipped'')) then 0
      when b.kind=''reserve'' and exists(select from public.workout_reservations x
        where x.id=b.id and x.source=''default'' and x.session_start>now()+interval ''1 day'') then 2
      else 1 end,';
begin
 if position(old_order in body)=0 then raise exception 'unexpected bus definition'; end if;
 execute replace(body,old_order,new_order);
end $$;
