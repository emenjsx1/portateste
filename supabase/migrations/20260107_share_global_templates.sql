-- Migration: 20260107_share_global_templates
-- Description: Allow all accounts to view global templates (company_id IS NULL).

-- 1. DROP EXISTING POLICIES
DROP POLICY IF EXISTS "Users can view templates" ON message_templates;
DROP POLICY IF EXISTS "Admins can manage templates" ON message_templates;

-- 2. CREATE NEW POLICIES
-- Allow all authenticated users to view global templates OR their own company's templates
CREATE POLICY "Users can view global or own templates" 
ON message_templates 
FOR SELECT 
TO authenticated 
USING (
    company_id IS NULL 
    OR company_id = (SELECT company_id FROM profiles WHERE id = auth.uid())
);

-- Allow company admins to manage ONLY their own templates
CREATE POLICY "Company admins can manage own templates" 
ON message_templates 
FOR ALL 
TO authenticated 
USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()))
WITH CHECK (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

-- Allow Super Admins to manage ALL templates (including global ones)
CREATE POLICY "Super Admins can manage all templates" 
ON message_templates 
FOR ALL 
TO authenticated 
USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'))
WITH CHECK (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'));
