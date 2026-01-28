-- Atualizar função toggle_super_admin_role para sincronizar com profiles.is_super_admin
-- Sempre que alguém definir/remover super_admin na seção de super admin, deve atualizar automaticamente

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

  -- 4. Toggle e sincronizar com profiles.is_super_admin
  IF is_currently_super_admin THEN
    -- Demote: Delete row from user_roles AND update profiles.is_super_admin
    DELETE FROM user_roles WHERE user_id = target_user_id AND role = 'super_admin';
    UPDATE profiles SET is_super_admin = false WHERE id = target_user_id;
    RETURN FALSE; -- Now not super admin
  ELSE
    -- Promote: Insert row in user_roles AND update profiles.is_super_admin
    INSERT INTO user_roles (user_id, role) 
    VALUES (target_user_id, 'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
    
    UPDATE profiles 
    SET is_super_admin = true 
    WHERE id = target_user_id;
    
    RETURN TRUE; -- Now super admin
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Criar trigger para sincronizar quando user_roles for alterado diretamente
CREATE OR REPLACE FUNCTION sync_super_admin_from_user_roles()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.role = 'super_admin' THEN
    -- Quando adiciona role super_admin, atualiza profiles
    UPDATE profiles SET is_super_admin = true WHERE id = NEW.user_id;
  ELSIF TG_OP = 'DELETE' AND OLD.role = 'super_admin' THEN
    -- Quando remove role super_admin, atualiza profiles
    UPDATE profiles SET is_super_admin = false WHERE id = OLD.user_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Dropar triggers se já existirem
DROP TRIGGER IF EXISTS sync_super_admin_insert_trigger ON user_roles;
DROP TRIGGER IF EXISTS sync_super_admin_delete_trigger ON user_roles;

-- Criar triggers separados para INSERT e DELETE
CREATE TRIGGER sync_super_admin_insert_trigger
AFTER INSERT ON user_roles
FOR EACH ROW
WHEN (NEW.role = 'super_admin')
EXECUTE FUNCTION sync_super_admin_from_user_roles();

CREATE TRIGGER sync_super_admin_delete_trigger
AFTER DELETE ON user_roles
FOR EACH ROW
WHEN (OLD.role = 'super_admin')
EXECUTE FUNCTION sync_super_admin_from_user_roles();


