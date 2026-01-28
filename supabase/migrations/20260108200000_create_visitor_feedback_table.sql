-- Create visitor_feedback table
CREATE TABLE IF NOT EXISTS public.visitor_feedback (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    visitor_id UUID NOT NULL REFERENCES public.visitors(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.visitor_feedback ENABLE ROW LEVEL SECURITY;

-- Grant access to authenticated and anon users
GRANT SELECT, INSERT ON public.visitor_feedback TO authenticated, anon, service_role;

-- RLS Policies
CREATE POLICY "Enable read access for all users" ON public.visitor_feedback
    FOR SELECT USING (true);

CREATE POLICY "Enable insert access for all users" ON public.visitor_feedback
    FOR INSERT WITH CHECK (true);

-- Update get_visitor_for_feedback function to join with visitor_feedback
CREATE OR REPLACE FUNCTION public.get_visitor_for_feedback(visitor_id UUID)
RETURNS TABLE (
  full_name TEXT, 
  company_name TEXT, 
  company_id UUID,
  manager_name TEXT,
  manager_email TEXT,
  department_name TEXT,
  rating INTEGER, 
  feedback TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    v.full_name, 
    v.company_name,
    v.company_id,
    m.name as manager_name,
    m.email as manager_email,
    d.name as department_name,
    vf.rating, 
    vf.feedback
  FROM public.visitors v
  LEFT JOIN public.visitor_feedback vf ON v.id = vf.visitor_id
  LEFT JOIN public.managers m ON v.manager_id = m.id
  LEFT JOIN public.departments d ON v.department_id = d.id
  WHERE v.id = get_visitor_for_feedback.visitor_id;
END;
$$;

-- Update submit_visitor_feedback function to insert into visitor_feedback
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
  v_existing_feedback_id UUID;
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

  -- Check if feedback already exists for this visitor
  SELECT id INTO v_existing_feedback_id FROM public.visitor_feedback WHERE visitor_id = p_visitor_id;

  IF v_existing_feedback_id IS NOT NULL THEN
    -- Update existing feedback
    UPDATE public.visitor_feedback
    SET 
      rating = p_rating,
      feedback = p_feedback,
      created_at = NOW()
    WHERE id = v_existing_feedback_id;
  ELSE
    -- Insert new feedback
    INSERT INTO public.visitor_feedback (visitor_id, rating, feedback)
    VALUES (p_visitor_id, p_rating, p_feedback);
  END IF;

  RETURN json_build_object('success', true);
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_visitor_for_feedback(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_visitor_feedback(UUID, INTEGER, TEXT) TO anon, authenticated, service_role;
