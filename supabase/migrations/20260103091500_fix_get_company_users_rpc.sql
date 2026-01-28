CREATE OR REPLACE FUNCTION public.get_company_users()
 RETURNS TABLE(id uuid, full_name text, phone text, created_at timestamp with time zone, email character varying, role app_role)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_company_id uuid;
BEGIN
  -- Get company_id of the executing user
  SELECT company_id INTO v_company_id
  FROM public.profiles
  WHERE profiles.id = auth.uid();

  IF v_company_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    p.phone,
    p.created_at,
    u.email::varchar,
    COALESCE(ur.role, 'user'::app_role) as role
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE p.company_id = v_company_id;
END;
$function$;
