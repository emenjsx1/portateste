-- Fix RLS policies for whatsapp_instances to allow INSERT
-- This resolves the "new row violates row-level security policy" error

-- Drop existing policies that might be conflicting
DROP POLICY IF EXISTS "Admins can manage own company whatsapp instances" ON public.whatsapp_instances;
DROP POLICY IF EXISTS "Managers can manage WhatsApp instances" ON public.whatsapp_instances;

-- Create comprehensive policy for INSERT, UPDATE, DELETE with proper WITH CHECK
CREATE POLICY "Admins can manage own company whatsapp instances" 
ON public.whatsapp_instances
FOR ALL
USING (
  company_id = public.get_user_company_id(auth.uid()) 
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role) 
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  )
)
WITH CHECK (
  company_id = public.get_user_company_id(auth.uid()) 
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role) 
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  )
);

-- Note: Evolution API deletion will be handled by the whatsapp Edge Function
-- when delete action is triggered from the frontend
