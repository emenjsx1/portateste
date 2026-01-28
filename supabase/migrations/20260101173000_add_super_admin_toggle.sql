-- Function to toggle super_admin role for a user
-- Only callable by existing super_admins

CREATE OR REPLACE FUNCTION toggle_super_admin_role(target_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  is_currently_super_admin BOOLEAN;
BEGIN
  -- 1. Check if executing user is super_admin
  IF NOT EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized. Only Super Admins can promote/demote users.';
  END IF;

  -- 2. Prevent demoting yourself (optional safety, but good practice to avoid lockout)
  IF target_user_id = auth.uid() THEN
     RAISE EXCEPTION 'Cannot change your own role.';
  END IF;

  -- 3. Check current status
  SELECT EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = target_user_id AND role = 'super_admin'
  ) INTO is_currently_super_admin;

  -- 4. Toggle
  IF is_currently_super_admin THEN
    -- Demote: Delete row
    DELETE FROM user_roles WHERE user_id = target_user_id AND role = 'super_admin';
    RETURN FALSE; -- Now not super admin
  ELSE
    -- Promote: Insert row
    -- Ensure we don't duplicate if unique constraint exists, but distinct check helps.
    INSERT INTO user_roles (user_id, role) VALUES (target_user_id, 'super_admin');
    RETURN TRUE; -- Now super admin
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION toggle_super_admin_role(UUID) TO authenticated;
