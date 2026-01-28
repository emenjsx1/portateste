-- Function to get basic visitor info for feedback page (Bypassing RLS safely)
CREATE OR REPLACE FUNCTION public.get_visitor_for_feedback(visitor_id UUID)
RETURNS TABLE (full_name TEXT, company_name TEXT, rating INTEGER, feedback TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT v.full_name, v.company_name, v.rating, v.feedback
  FROM public.visitors v
  WHERE v.id = visitor_id;
END;
$$;

-- Function to submit feedback (Bypassing RLS safely)
CREATE OR REPLACE FUNCTION public.submit_visitor_feedback(
  p_visitor_id UUID,
  p_rating INTEGER,
  p_feedback TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_visitor_id UUID;
BEGIN
  -- Validate rating
  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  -- Check if visitor exists
  SELECT id INTO v_visitor_id FROM public.visitors WHERE id = p_visitor_id;
  
  IF v_visitor_id IS NULL THEN
    RAISE EXCEPTION 'Visitor not found';
  END IF;

  -- Update feedback
  UPDATE public.visitors
  SET 
    rating = p_rating,
    feedback = p_feedback,
    feedback_at = NOW()
  WHERE id = p_visitor_id;

  RETURN json_build_object('success', true);
END;
$$;

-- Grant access to anon and authenticated roles
GRANT EXECUTE ON FUNCTION public.get_visitor_for_feedback(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_visitor_feedback(UUID, INTEGER, TEXT) TO anon, authenticated, service_role;
