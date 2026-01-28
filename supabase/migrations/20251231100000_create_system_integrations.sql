
create table if not exists public.system_integrations (
    id uuid not null default gen_random_uuid(),
    service_name text not null,
    config jsonb not null default '{}'::jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint system_integrations_pkey primary key (id),
    constraint system_integrations_service_name_key unique (service_name)
);

alter table public.system_integrations enable row level security;

create policy "Enable read access for authenticated users"
on public.system_integrations
for select
to authenticated
using (true);

create policy "Enable insert/update for super admins only"
on public.system_integrations
for all
to authenticated
using (
  exists (
    select 1 from profiles
    where profiles.id = auth.uid()
    and profiles.role = 'super_admin'
  )
);
