-- Fix RLS for whatsapp_instances to allow INSERT with WITH CHECK clause
DROP POLICY IF EXISTS "Admins can manage own company whatsapp instances" ON public.whatsapp_instances;

CREATE POLICY "Admins can manage own company whatsapp instances" ON public.whatsapp_instances
    FOR ALL
    TO authenticated
    USING (
        (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
        AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND (user_roles.role = ANY(ARRAY['admin'::app_role, 'super_admin'::app_role]))))
    )
    WITH CHECK (
        (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
        AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND (user_roles.role = ANY(ARRAY['admin'::app_role, 'super_admin'::app_role]))))
    );

-- Fix RLS for managers to allow INSERT with WITH CHECK clause
DROP POLICY IF EXISTS "Admins can manage their company managers" ON public.managers;

CREATE POLICY "Admins can manage their company managers" ON public.managers
    FOR ALL
    TO authenticated
    USING (
        (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
        AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND (user_roles.role = ANY(ARRAY['admin'::app_role, 'super_admin'::app_role]))))
    )
    WITH CHECK (
        (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
        AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid() AND (user_roles.role = ANY(ARRAY['admin'::app_role, 'super_admin'::app_role]))))
    );
