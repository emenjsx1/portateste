-- Migration: 20260107_fix_recursion
-- Description: Fix infinite recursion in profiles RLS by using SECURITY DEFINER function

-- 1. Ensure the helper function is robust and SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM public.profiles WHERE id = _user_id;
$$;

-- 2. Drop the recursive policy
DROP POLICY IF EXISTS "Users can view profiles in same company" ON profiles;

-- 3. Re-create the policy using the SECURITY DEFINER function to break recursion
CREATE POLICY "Users can view profiles in same company"
ON profiles
FOR SELECT
TO authenticated
USING (
  (company_id = get_user_company_id(auth.uid())) 
  OR 
  (id = auth.uid()) -- Users can always see themselves
);

-- 4. Ensure Super Admin policy is also safe (it uses user_roles, which is fine, but good to double check)
-- Existing: Super Admins can view all profiles
-- No change needed if it only queries user_roles.
