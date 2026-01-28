-- Migration to fix registration, roles and duplicates
-- 1. Update checkout_transaction to include country, province and update profile details
-- 2. Ensure company creator gets 'admin' role
-- 3. Add procedure to safely delete users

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
    v_payment_request_id uuid;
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
        cnpj, -- mapping nuit to cnpj as per schema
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
        phone = p_phone -- Ensure the contact info is loaded into profile
    WHERE id = v_user_id;

    -- 3. Ensure User has ADMIN role for this company
    -- This fixes Issue #8: creator must be admin
    INSERT INTO public.user_roles (user_id, company_id, role)
    VALUES (v_user_id, v_company_id, 'admin')
    ON CONFLICT (user_id, company_id, role) DO NOTHING;

    -- 4. Create Payment Request
    INSERT INTO public.payment_requests (
        company_id,
        new_plan_id,
        amount,
        payment_method,
        status,
        created_at
    ) VALUES (
        v_company_id,
        p_plan_id,
        p_amount,
        p_payment_method,
        'pending',
        now()
    )
    RETURNING id INTO v_payment_request_id;

    -- Return result
    RETURN json_build_object(
        'company_id', v_company_id,
        'payment_request_id', v_payment_request_id
    );
END;
$$;

-- Function to safely delete a user entirely (Auth + Profile + Roles)
-- Required to solve Issue #3 (Remove duplicates)
CREATE OR REPLACE FUNCTION public.delete_user_entirely(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Delete from user_roles
    DELETE FROM public.user_roles WHERE user_id = p_user_id;
    
    -- Delete from profiles
    DELETE FROM public.profiles WHERE id = p_user_id;
    
    -- Delete from auth.users (requires service_role usually, but SECURITY DEFINER handles it if granted)
    DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;
