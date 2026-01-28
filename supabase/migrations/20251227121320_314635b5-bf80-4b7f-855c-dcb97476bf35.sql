-- 1) Apply approved payment requests to company plans automatically
CREATE OR REPLACE FUNCTION public.apply_payment_request_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only act when status transitions to approved
  IF (TG_OP = 'UPDATE')
     AND (NEW.status = 'approved')
     AND (OLD.status IS DISTINCT FROM 'approved') THEN

    -- Expire any active plan for the company
    UPDATE public.company_plans
      SET status = 'expired'
    WHERE company_id = NEW.company_id
      AND status = 'active';

    -- Activate the new plan for 30 days
    INSERT INTO public.company_plans (
      company_id,
      plan_id,
      status,
      started_at,
      expires_at
    ) VALUES (
      NEW.company_id,
      NEW.new_plan_id,
      'active',
      now(),
      now() + interval '30 days'
    );

    -- Notify the company in-app (realtime-capable)
    INSERT INTO public.notifications (company_id, type, title, message, data)
    VALUES (
      NEW.company_id,
      'billing',
      'Plano aprovado',
      'Seu plano foi atualizado e já está ativo.',
      jsonb_build_object(
        'payment_request_id', NEW.id,
        'new_plan_id', NEW.new_plan_id,
        'amount', NEW.amount
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

-- 2) Trigger to run on approval
DROP TRIGGER IF EXISTS trg_apply_payment_request_approval ON public.payment_requests;
CREATE TRIGGER trg_apply_payment_request_approval
AFTER UPDATE OF status ON public.payment_requests
FOR EACH ROW
EXECUTE FUNCTION public.apply_payment_request_approval();
