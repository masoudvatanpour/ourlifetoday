create schema agent_private;
create schema fixture;
create table fixture.studio_access(user_id uuid primary key,studio_role text);
create table fixture.studio_mcp(id uuid,owner_id uuid,scopes text[],fingerprint text,expires_at timestamptz,minute_start timestamptz,minute_calls int,day_start date,day_calls int,last_used timestamptz);
create table fixture.workout_feed(id integer,payload jsonb, updated_at timestamptz);
create table fixture.workout_settings(owner_id uuid,enabled boolean);
create function agent_private.retry_seconds(boolean) returns int language sql as 'select 60';
