-- An administrator provisions access separately. The browser cannot self-enrol.
create table public.rental_owners (
  owner_id uuid primary key references auth.users(id) on delete cascade
);
create table public.rental_properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.rental_owners(owner_id),
  address text not null check (length(trim(address)) between 1 and 350),
  tenant_name text not null default '',
  tenant_phone text not null default '',
  tenant_email text not null default '',
  monthly_rent numeric(14,2) not null default 0 check (monthly_rent >= 0),
  deposit numeric(14,2) not null default 0 check (deposit >= 0),
  lease_start date,
  lease_end date,
  status text not null default 'Occupied',
  created_at timestamptz not null default now(),
  unique (owner_id,id),
  check (lease_start is null or lease_end is null or lease_start <= lease_end)
);
create table public.rental_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  property_id uuid not null,
  kind text not null check (kind in ('Reminder','Maintenance','Income','Expense','Appliance')),
  title text not null check (length(trim(title)) between 1 and 350),
  date date not null,
  priority text not null default 'Normal',
  done boolean not null default false,
  notes text not null default '',
  amount numeric(14,2) not null default 0 check (amount >= 0),
  foreign key(owner_id,property_id) references public.rental_properties(owner_id,id) on delete cascade
);
create index rental_by_property on public.rental_entries(owner_id,property_id,date);
alter table public.rental_owners enable row level security;
alter table public.rental_properties enable row level security;
alter table public.rental_entries enable row level security;
revoke all on public.rental_owners,public.rental_properties,public.rental_entries from anon,authenticated,public;
grant select on public.rental_owners to authenticated;
grant select,insert,update,delete on public.rental_properties,public.rental_entries to authenticated;
create policy own_access on public.rental_owners for select to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'provider') = 'google');
create policy own_properties on public.rental_properties to authenticated
  using (owner_id in (select owner_id from public.rental_owners))
  with check (owner_id in (select owner_id from public.rental_owners));
create policy own_entries on public.rental_entries to authenticated
  using (owner_id in (select owner_id from public.rental_owners))
  with check (owner_id in (select owner_id from public.rental_owners));
