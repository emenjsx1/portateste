-- Remove duplicate 'user' roles where admin role exists
-- Keep only the admin role for company creators
DELETE FROM public.user_roles
WHERE role = 'user'::app_role
AND user_id IN (
    SELECT user_id 
    FROM public.user_roles 
    WHERE role = 'admin'::app_role
);

-- Update checkout_transaction to NOT create payment_request
-- Payment request will be created by create-payment Edge Function only
CREATE OR REPLACE FUNCTION public.checkout_transaction(
    p_company_name text,
    p_address text,
    p_city text,
    p_nuit text,
    p_phone text,
    p_country text,
    p_province text,
    p_plan_id uuid,
    p_amount numeric,
    p_payment_method text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_company_id uuid;
    v_user_id uuid;
    v_user_email text;
BEGIN
    -- Get current user ID
    v_user_id := auth.uid();
    
    -- validate user
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User not authenticated';
    END IF;

    -- Get user email
    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;

    -- 1. Create Company
    INSERT INTO public.companies (
        name,
        address,
        city,
        cnpj,
        phone,
        email,
        country,
        province
    ) VALUES (
        p_company_name,
        p_address,
        p_city,
        p_nuit,
        p_phone,
        v_user_email,
        p_country,
        p_province
    )
    RETURNING id INTO v_company_id;

    -- 2. Link User to Company and Update Profile Phone
    UPDATE public.profiles
    SET 
        company_id = v_company_id,
        phone = p_phone
    WHERE id = v_user_id;

    -- 3. Ensure User has ADMIN role ONLY (not user role)
    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_user_id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;

    -- Return result (no payment_request created here)
    RETURN json_build_object(
        'company_id', v_company_id
    );
END;
$$;
