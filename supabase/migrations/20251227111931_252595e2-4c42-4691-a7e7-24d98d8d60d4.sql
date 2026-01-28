-- Allow users to insert company_plans for their own company during checkout
CREATE POLICY "Users can create their company plan"
ON public.company_plans
FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT id FROM public.companies WHERE id = company_id
  )
);

-- Allow users to update their own company plan
CREATE POLICY "Users can update their company plan"
ON public.company_plans
FOR UPDATE
USING (company_id = get_user_company_id(auth.uid()))
WITH CHECK (company_id = get_user_company_id(auth.uid()));