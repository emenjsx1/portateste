DROP FUNCTION IF EXISTS get_invitation_by_token(text);

CREATE OR REPLACE FUNCTION get_invitation_by_token(token_input text)
RETURNS TABLE (
  id uuid,
  company_id uuid,
  email text,
  role app_role,
  company_name text,
  status text,
  expires_at timestamptz,
  phone text
) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ui.id,
    ui.company_id,
    ui.email,
    ui.role,
    c.name as company_name,
    ui.status,
    ui.expires_at,
    ui.phone
  FROM user_invitations ui
  JOIN companies c ON c.id = ui.company_id
  WHERE ui.token = token_input
  AND ui.status = 'pending'
  AND ui.expires_at > now();
END;
$$;
