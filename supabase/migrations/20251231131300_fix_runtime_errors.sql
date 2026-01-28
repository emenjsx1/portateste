-- Fix runtime errors for Super Admin dashboard
-- 1. Fix type mismatch in get_super_admin_companies RPC
-- 2. Add Super Admin RLS policies for invoices
-- 3. Ensure profiles RLS policy for Super Admin

-- Drop and recreate get_super_admin_companies with proper type casting
DROP FUNCTION IF EXISTS get_super_admin_companies();

CREATE OR REPLACE FUNCTION get_super_admin_companies()
RETURNS TABLE (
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
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.name,
    c.email,
    c.phone,
    c.city,
    c.address,
    c.website,
    c.cnpj,
    c.created_at,
    pl.name AS plan_name,
    pl.price::double precision AS plan_price, -- Cast numeric to double precision
    cp.status AS plan_status,
    (SELECT count(*) FROM public.profiles p WHERE p.company_id = c.id) AS users_count,
    (SELECT count(*) FROM public.visitors v WHERE v.company_id = c.id) AS visitors_count
  FROM 
    public.companies c
  LEFT JOIN 
    public.company_plans cp ON c.id = cp.company_id AND cp.status = 'active'
  LEFT JOIN 
    public.plans pl ON cp.plan_id = pl.id
  ORDER BY 
    c.created_at DESC;
END;
$$;

-- Add Super Admin RLS policy for invoices table
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'invoices' 
    AND policyname = 'Super admins can view all invoices'
  ) THEN
    CREATE POLICY "Super admins can view all invoices" ON public.invoices
      FOR SELECT
      USING (public.is_super_admin(auth.uid()));
  END IF;
END $$;

-- Ensure Super Admin can view all profiles (policy should exist, but verify)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
    AND policyname = 'Super admins can view all profiles'
  ) THEN
    CREATE POLICY "Super admins can view all profiles" ON public.profiles
      FOR SELECT
      USING (public.is_super_admin(auth.uid()));
  END IF;
END $$;
