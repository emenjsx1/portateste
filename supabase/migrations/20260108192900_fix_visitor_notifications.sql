-- Fix Visitor Notifications: Simpler approach using database function
-- Instead of HTTP calls, we'll use the existing notification utility from frontend

-- Drop the existing trigger
DROP TRIGGER IF EXISTS on_visitor_status_change ON public.visitors;

-- Recreate the function to just create in-app notifications
-- The frontend will handle email/WhatsApp via the Edge Function
CREATE OR REPLACE FUNCTION public.notify_visitor_status_change() 
RETURNS trigger
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Create in-app notification for check-in
  IF NEW.status = 'checked_in' AND (OLD.status IS NULL OR OLD.status != 'checked_in') THEN
    INSERT INTO public.notifications (company_id, type, title, message, data)
    VALUES (
      NEW.company_id,
      'check_in',
      'Novo Check-in',
      'Visitante ' || NEW.full_name || ' fez check-in',
      jsonb_build_object('visitor_id', NEW.id, 'visitor_name', NEW.full_name)
    );
  END IF;
  
  -- Create in-app notification for check-out
  IF NEW.status = 'checked_out' AND (OLD.status IS NULL OR OLD.status != 'checked_out') THEN
    INSERT INTO public.notifications (company_id, type, title, message, data)
    VALUES (
      NEW.company_id,
      'check_out',
      'Check-out realizado',
      'Visitante ' || NEW.full_name || ' fez check-out',
      jsonb_build_object('visitor_id', NEW.id, 'visitor_name', NEW.full_name)
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger
CREATE TRIGGER on_visitor_status_change 
AFTER INSERT OR UPDATE OF status ON public.visitors 
FOR EACH ROW 
EXECUTE FUNCTION public.notify_visitor_status_change();
