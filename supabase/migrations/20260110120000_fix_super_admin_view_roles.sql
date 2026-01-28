-- Fix RLS policy for user_roles to allow Super Admins to view all roles
-- This fixes the issue where Super Admins cannot see other Super Admin roles
-- IMPORTANT: Uses is_super_admin() function (SECURITY DEFINER) to prevent infinite recursion

-- Drop existing policy if it exists (to avoid conflicts)
DROP POLICY IF EXISTS "Super admins can view all roles" ON public.user_roles;

-- Create a new policy that uses the is_super_admin() function (SECURITY DEFINER)
-- This function bypasses RLS, preventing infinite recursion
CREATE POLICY "Super admins can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  public.is_super_admin(auth.uid())
);

-- Create a function to get all super admin user IDs
-- This is more secure and efficient than direct queries
CREATE OR REPLACE FUNCTION get_super_admin_ids()
RETURNS TABLE (user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if the calling user is a super admin
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized. Only Super Admins can access this function.';
  END IF;

  RETURN QUERY
  SELECT ur.user_id
  FROM public.user_roles ur
  WHERE ur.role = 'super_admin';
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_super_admin_ids() TO authenticated;

