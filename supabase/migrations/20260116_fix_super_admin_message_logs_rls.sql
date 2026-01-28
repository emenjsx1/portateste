-- ============================================================================
-- PORTACONTROL - FIX SUPER ADMIN MESSAGE_LOGS RLS POLICIES
-- ============================================================================
-- This migration fixes the 403 Forbidden error when Super Admins try to
-- access message_logs in the Super Admin Chat

-- Remove ALL old conflicting policies
DROP POLICY IF EXISTS "Super admins can view all message logs" ON public.message_logs;
DROP POLICY IF EXISTS "Super Admins can manage all message_logs" ON public.message_logs;
DROP POLICY IF EXISTS "Users can view own company message logs" ON public.message_logs;
DROP POLICY IF EXISTS "Users can view company message logs" ON public.message_logs;
DROP POLICY IF EXISTS "Users can insert own company message logs" ON public.message_logs;
DROP POLICY IF EXISTS "Users can insert company message logs" ON public.message_logs;

-- Create comprehensive policy for Super Admins (using user_roles table)
-- This allows Super Admins to do ALL operations (SELECT, INSERT, UPDATE, DELETE)
CREATE POLICY "Super Admins can manage all message_logs"
ON public.message_logs FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
  OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND is_super_admin = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
  OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND is_super_admin = true
  )
);

-- Re-create policy for regular users to view their own company's message logs
CREATE POLICY "Users can view own company message logs"
ON public.message_logs FOR SELECT
TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
  OR
  -- Allow if no company_id (system messages)
  company_id IS NULL
);

-- Re-create policy for regular users to insert their own company's message logs
CREATE POLICY "Users can insert own company message logs"
ON public.message_logs FOR INSERT
TO authenticated
WITH CHECK (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
  OR
  -- Allow if no company_id (system messages)
  company_id IS NULL
);

-- Ensure RLS is enabled
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;

