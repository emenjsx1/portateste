-- Migration to add auto-checkout functionality
-- This function automatically checks out visitors who have been checked in for longer than max_visit_hours

CREATE OR REPLACE FUNCTION public.auto_checkout_visitors()
RETURNS TABLE(
  visitor_id uuid,
  visitor_name text,
  company_name text,
  hours_checked_in numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_visitor RECORD;
  v_hours_checked_in numeric;
  v_checked_out_count integer := 0;
BEGIN
  -- Loop through all checked-in visitors
  FOR v_visitor IN 
    SELECT 
      v.id,
      v.full_name,
      v.company_id,
      v.check_in_at,
      c.name as company_name,
      c.auto_checkout,
      COALESCE(c.max_visit_hours, 24) as max_visit_hours
    FROM public.visitors v
    INNER JOIN public.companies c ON c.id = v.company_id
    WHERE v.status = 'checked_in'
      AND v.check_in_at IS NOT NULL
      AND c.auto_checkout = true
  LOOP
    -- Calculate hours since check-in
    v_hours_checked_in := EXTRACT(EPOCH FROM (NOW() - v_visitor.check_in_at)) / 3600;
    
    -- If visitor has been checked in longer than max_visit_hours, check them out
    IF v_hours_checked_in >= v_visitor.max_visit_hours THEN
      -- Update visitor status to checked_out
      UPDATE public.visitors
      SET 
        status = 'checked_out',
        check_out_at = NOW(),
        updated_at = NOW()
      WHERE id = v_visitor.id
        AND status = 'checked_in'; -- Only update if still checked_in (avoid race conditions)
      
      -- Return information about checked out visitor
      visitor_id := v_visitor.id;
      visitor_name := v_visitor.full_name;
      company_name := v_visitor.company_name;
      hours_checked_in := v_hours_checked_in;
      
      v_checked_out_count := v_checked_out_count + 1;
      
      -- Return this row
      RETURN NEXT;
    END IF;
  END LOOP;
  
  -- Log the result
  RAISE NOTICE 'Auto-checkout completed: % visitors checked out', v_checked_out_count;
  
  RETURN;
END;
$$;

-- Grant execute permission to authenticated users (though this will run with SECURITY DEFINER)
GRANT EXECUTE ON FUNCTION public.auto_checkout_visitors() TO authenticated;

-- Create an index to improve performance of the auto-checkout query
CREATE INDEX IF NOT EXISTS idx_visitors_auto_checkout 
ON public.visitors(company_id, status, check_in_at) 
WHERE status = 'checked_in' AND check_in_at IS NOT NULL;

-- Add comment
COMMENT ON FUNCTION public.auto_checkout_visitors() IS 
'Automatically checks out visitors who have been checked in for longer than their company''s max_visit_hours setting. Only processes visitors from companies with auto_checkout enabled.';

