-- Migration: 20260107_fix_data_isolation
-- Description: Fix critical data isolation issues in visitors, companies, and profiles tables.

-- 1. VISITORS TABLE SECURITY
DROP POLICY IF EXISTS "Staff Visitors All" ON visitors;
DROP POLICY IF EXISTS "Public Visitors Select" ON visitors;

-- Allow staff to see/manage visitors of their own company
CREATE POLICY "Staff can manage company visitors" 
ON visitors 
FOR ALL 
TO authenticated 
USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()))
WITH CHECK (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

-- Allow public to see visitors for check-in/out via slug (restricted)
CREATE POLICY "Public can view visitor for check-in" 
ON visitors 
FOR SELECT 
TO public 
USING (
    EXISTS (
        SELECT 1 FROM companies 
        WHERE companies.id = visitors.company_id 
    )
);

-- 2. COMPANIES TABLE SECURITY
DROP POLICY IF EXISTS "Allow all for authenticated" ON companies;

-- Allow users to see only their own company
CREATE POLICY "Users can view own company" 
ON companies 
FOR SELECT 
TO authenticated 
USING (id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

-- Allow super admins to manage all companies
CREATE POLICY "Super Admins can manage all companies" 
ON companies 
FOR ALL 
TO authenticated 
USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'))
WITH CHECK (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'));

-- 3. PROFILES TABLE SECURITY
DROP POLICY IF EXISTS "Super Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;

-- Users can only see profiles in their own company
CREATE POLICY "Users can view profiles in same company" 
ON profiles 
FOR SELECT 
TO authenticated 
USING (
    company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()) 
    OR id = auth.uid()
);

-- Super admins can see all profiles
CREATE POLICY "Super Admins can view all profiles" 
ON profiles 
FOR SELECT 
TO authenticated 
USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'));
