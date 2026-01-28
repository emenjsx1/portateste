-- ============================================================================
-- PORTACONTROL - FIX SUPER ADMIN RLS POLICIES
-- ============================================================================

-- Enable RLS to be sure
ALTER TABLE whatsapp_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 1. WhatsApp Instances: Allow Super Admins to view ALL
DROP POLICY IF EXISTS "Super Admins can view all whatsapp_instances" ON whatsapp_instances;
CREATE POLICY "Super Admins can view all whatsapp_instances"
ON whatsapp_instances FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);

-- 2. Companies: Allow Super Admins to view ALL (needed for joins)
DROP POLICY IF EXISTS "Super Admins can view all companies" ON companies;
CREATE POLICY "Super Admins can view all companies"
ON companies FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);

-- 3. Profiles: Allow Super Admins to view ALL (for User Management)
DROP POLICY IF EXISTS "Super Admins can view all profiles" ON profiles;
CREATE POLICY "Super Admins can view all profiles"
ON profiles FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);
