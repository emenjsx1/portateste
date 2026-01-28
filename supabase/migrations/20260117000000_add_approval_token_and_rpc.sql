-- Add approval_token field to visitors table for unique, single-use approval links
-- This ensures each approval link can only be used once and is unique

ALTER TABLE visitors 
ADD COLUMN IF NOT EXISTS approval_token TEXT UNIQUE;

-- Generate tokens for existing visitors that don't have one
-- Using a combination of visitor ID and random string for uniqueness
UPDATE visitors 
SET approval_token = gen_random_uuid()::text || '-' || substring(id::text, 1, 8)
WHERE approval_token IS NULL;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_visitors_approval_token ON visitors(approval_token) WHERE approval_token IS NOT NULL;

-- Function to approve visitor atomically using approval_token
-- This ensures the approval can only happen once and prevents race conditions
CREATE OR REPLACE FUNCTION public.approve_visitor_by_token(
    p_approval_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_visitor RECORD;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_result JSONB;
BEGIN
    -- Find visitor by approval_token and check if already processed
    SELECT id, status, approved_at, rejected_at, company_id, full_name
    INTO v_visitor
    FROM visitors
    WHERE approval_token = p_approval_token;
    
    -- If visitor not found
    IF v_visitor IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Token de aprovação inválido ou não encontrado'
        );
    END IF;
    
    -- Check if already approved
    IF v_visitor.approved_at IS NOT NULL OR v_visitor.status IN ('checked_in', 'checked_out') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi aprovada anteriormente',
            'status', v_visitor.status,
            'approved_at', v_visitor.approved_at
        );
    END IF;
    
    -- Check if already rejected
    IF v_visitor.rejected_at IS NOT NULL OR v_visitor.status = 'rejected' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi rejeitada',
            'status', v_visitor.status,
            'rejected_at', v_visitor.rejected_at
        );
    END IF;
    
    -- Check if status is pending
    IF v_visitor.status != 'pending' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita não está mais pendente',
            'status', v_visitor.status
        );
    END IF;
    
    -- Atomic update: approve visitor and set check-in status
    -- Using WHERE clause with all conditions to ensure atomicity
    UPDATE visitors
    SET 
        status = 'checked_in',
        approved_at = v_now,
        check_in_at = v_now,
        updated_at = v_now,
        approval_token = NULL -- Invalidate token after use (single-use link)
    WHERE id = v_visitor.id
        AND approval_token = p_approval_token -- Must match the token
        AND status = 'pending' -- Must still be pending
        AND approved_at IS NULL -- Must not be approved yet
        AND rejected_at IS NULL; -- Must not be rejected yet
    
    -- Check if update was successful (affected any rows)
    IF NOT FOUND THEN
        -- Another request processed it first (race condition handled)
        SELECT status, approved_at, rejected_at
        INTO v_visitor
        FROM visitors
        WHERE id = v_visitor.id;
        
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi processada por outra requisição',
            'status', v_visitor.status,
            'approved_at', v_visitor.approved_at,
            'rejected_at', v_visitor.rejected_at
        );
    END IF;
    
    -- Return success with visitor data
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Visitante aprovado e check-in realizado com sucesso',
        'visitor_id', v_visitor.id,
        'status', 'checked_in',
        'approved_at', v_now
    );
END;
$$;

-- Function to reject visitor atomically using approval_token
CREATE OR REPLACE FUNCTION public.reject_visitor_by_token(
    p_approval_token TEXT,
    p_rejection_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_visitor RECORD;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_result JSONB;
BEGIN
    -- Find visitor by approval_token
    SELECT id, status, approved_at, rejected_at, company_id, full_name, notes
    INTO v_visitor
    FROM visitors
    WHERE approval_token = p_approval_token;
    
    -- If visitor not found
    IF v_visitor IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Token de aprovação inválido ou não encontrado'
        );
    END IF;
    
    -- Check if already processed
    IF v_visitor.approved_at IS NOT NULL OR v_visitor.status IN ('checked_in', 'checked_out') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi aprovada e não pode ser rejeitada',
            'status', v_visitor.status
        );
    END IF;
    
    IF v_visitor.rejected_at IS NOT NULL OR v_visitor.status = 'rejected' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi rejeitada anteriormente',
            'status', v_visitor.status
        );
    END IF;
    
    -- Atomic update: reject visitor
    UPDATE visitors
    SET 
        status = 'rejected',
        rejected_at = v_now,
        updated_at = v_now,
        notes = CASE 
            WHEN p_rejection_reason IS NOT NULL THEN 
                CONCAT('REJEITADO: ', p_rejection_reason, ' | ', COALESCE(v_visitor.notes, ''))
            ELSE 
                CONCAT('REJEITADO | ', COALESCE(v_visitor.notes, ''))
        END,
        approval_token = NULL -- Invalidate token after use
    WHERE id = v_visitor.id
        AND approval_token = p_approval_token
        AND status = 'pending'
        AND approved_at IS NULL
        AND rejected_at IS NULL;
    
    -- Check if update was successful
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Esta visita já foi processada por outra requisição'
        );
    END IF;
    
    -- Return success
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Visita rejeitada com sucesso',
        'visitor_id', v_visitor.id,
        'status', 'rejected',
        'rejected_at', v_now
    );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.approve_visitor_by_token(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.reject_visitor_by_token(TEXT, TEXT) TO authenticated, anon;

-- Add comment for documentation
COMMENT ON COLUMN visitors.approval_token IS 'Token único para link de aprovação. Invalidado após uso (single-use).';
COMMENT ON FUNCTION public.approve_visitor_by_token(TEXT) IS 'Aprova visitante atomicamente usando approval_token. Garante uso único do link.';
COMMENT ON FUNCTION public.reject_visitor_by_token(TEXT, TEXT) IS 'Rejeita visitante atomicamente usando approval_token. Garante uso único do link.';

