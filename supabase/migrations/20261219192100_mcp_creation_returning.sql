-- PostgREST includes primary keys in INSERT RETURNING, even when omitted
-- from the response projection. Existing Studio owner policies still apply.
grant select (owner_id) on public.studio_mcp to authenticated;
