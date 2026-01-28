-- Revert insecure company_plans policies added previously
DROP POLICY IF EXISTS "Users can create their company plan" ON public.company_plans;
DROP POLICY IF EXISTS "Users can update their company plan" ON public.company_plans;