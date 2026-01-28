-- Create a function to get all users with their company and plan details for Super Admin
create or replace function get_super_admin_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  avatar_url text,
  company_id uuid,
  company_name text,
  company_cnpj text,
  subscription_status text,
  plan_name text,
  plan_id uuid,
  expires_at timestamptz
)
language plpgsql
security definer
as $$
begin
  return query
  select 
    au.id as user_id,
    au.email::text, -- Cast to text to ensure compatibility
    p.full_name,
    p.phone,
    p.avatar_url,
    c.id as company_id,
    c.name as company_name,
    c.cnpj as company_cnpj,
    cp.status as subscription_status,
    pl.name as plan_name,
    pl.id as plan_id,
    cp.expires_at
  from 
    auth.users au
  left join 
    public.profiles p on au.id = p.id
  left join 
    public.companies c on p.company_id = c.id
  left join 
    public.company_plans cp on c.id = cp.company_id and cp.status = 'active'
  left join 
    public.plans pl on cp.plan_id = pl.id
  order by 
    au.created_at desc;
end;
$$;

-- Create a function to get all companies with their stats for Super Admin
create or replace function get_super_admin_companies()
returns table (
  id uuid,
  name text,
  email text,
  phone text,
  city text,
  address text,
  website text,
  cnpj text,
  created_at timestamptz,
  plan_name text,
  plan_price double precision,
  plan_status text,
  users_count bigint,
  visitors_count bigint
)
language plpgsql
security definer
as $$
begin
  return query
  select 
    c.id,
    c.name,
    c.email,
    c.phone,
    c.city,
    c.address,
    c.website,
    c.cnpj,
    c.created_at,
    pl.name as plan_name,
    pl.price as plan_price,
    cp.status as plan_status,
    (select count(*) from public.profiles p where p.company_id = c.id) as users_count,
    (select count(*) from public.visitors v where v.company_id = c.id) as visitors_count
  from 
    public.companies c
  left join 
    public.company_plans cp on c.id = cp.company_id and cp.status = 'active'
  left join 
    public.plans pl on cp.plan_id = pl.id
  order by 
    c.created_at desc;
end;
$$;
