-- Migration to fix checkout_transaction RPC
-- Fixes the error: "Column plan_id of relation payment_requests does not exist"
-- Updates the function to use 'new_plan_id' instead of 'plan_id'

CREATE OR REPLACE FUNCTION public.checkout_transaction(
    p_company_name text,
    p_address text,
    p_city text,
    p_nuit text,
    p_phone text,
    p_plan_id uuid,  -- This is the plan the user selected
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
BEGIN
    -- Get current user ID
    v_user_id := auth.uid();
    
    -- validate user
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User not authenticated';
    END IF;

    -- 1. Create Company
    INSERT INTO public.companies (
        name,
        address,
        city,
        cnpj, -- mapping nuit to cnpj as per schema
        phone,
        email
    ) VALUES (
        p_company_name,
        p_address,
        p_city,
        p_nuit,
        p_phone,
        (SELECT email FROM auth.users WHERE id = v_user_id)
    )
    RETURNING id INTO v_company_id;

    -- 2. Link User to Company
    UPDATE public.profiles
    SET company_id = v_company_id
    WHERE id = v_user_id;

    -- 3. Create Payment Request
    -- IMPORTANT: maps p_plan_id to new_plan_id, not plan_id
    INSERT INTO public.payment_requests (
        company_id,
        new_plan_id, -- Correct column name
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
