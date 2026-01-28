-- Create a function to delete a user account
-- This function can only be called by super admins
-- It deletes from auth.users, which cascades to public.profiles and other related data

CREATE OR REPLACE FUNCTION delete_user_account(target_user_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Check if executing user is super_admin
  IF NOT EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized. Only Super Admins can delete users.';
  END IF;

  -- Prevent deleting yourself (optional safety)
  IF target_user_id = auth.uid() THEN
     RAISE EXCEPTION 'Cannot delete your own account.';
  END IF;

  -- Delete from auth.users
  -- This requires the function to be SECURITY DEFINER and created by a superuser/admin
  DELETE FROM auth.users WHERE id = target_user_id;
  
  -- Use explicit delete on profiles if cascade fails or isn't perfect, 
  -- but we confirmed CASCADE on profiles_id_fkey, so this should be mostly automatic.
  -- However, sometimes auth deletions don't trigger public cascades immediately in all setups,
  -- but standard Supabase setup does.
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution to authenticated users (so they can call it, but logic checks role)
GRANT EXECUTE ON FUNCTION delete_user_account(UUID) TO authenticated;
