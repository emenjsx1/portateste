-- Migration: Security and Performance Fixes
-- Date: 2026-01-04
-- Description: Add missing RLS policies and create indexes for foreign keys

-- ============================================================================
-- PART 1: RLS POLICIES FOR MISSING TABLES
-- ============================================================================

-- 1. Campaigns Table Policies
CREATE POLICY "Users can view company campaigns" ON campaigns
FOR SELECT TO authenticated
USING (company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can manage campaigns" ON campaigns
FOR ALL TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'owner')
  )
);

-- 2. Notifications Table Policies
CREATE POLICY "Users can view own notifications" ON notifications
FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications" ON notifications
FOR UPDATE TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON notifications
FOR INSERT TO authenticated
WITH CHECK (true);

-- 3. Visit History Table Policies
CREATE POLICY "Users can view company visit history" ON visit_history
FOR SELECT TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);

CREATE POLICY "System can insert visit history" ON visit_history
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "Super admins can view all visit history" ON visit_history
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND is_super_admin = true
  )
);

-- ============================================================================
-- PART 2: PERFORMANCE INDEXES FOR FOREIGN KEYS
-- ============================================================================

-- Visitors table indexes (most critical - high traffic)
CREATE INDEX IF NOT EXISTS idx_visitors_company_id ON visitors(company_id);
CREATE INDEX IF NOT EXISTS idx_visitors_department_id ON visitors(department_id);
CREATE INDEX IF NOT EXISTS idx_visitors_manager_id ON visitors(manager_id);
CREATE INDEX IF NOT EXISTS idx_visitors_created_by ON visitors(created_by);
CREATE INDEX IF NOT EXISTS idx_visitors_checkout_by ON visitors(checkout_by);
CREATE INDEX IF NOT EXISTS idx_visitors_status ON visitors(status);
CREATE INDEX IF NOT EXISTS idx_visitors_check_in_at ON visitors(check_in_at);

-- Profiles table indexes
CREATE INDEX IF NOT EXISTS idx_profiles_company_id ON profiles(company_id);
CREATE INDEX IF NOT EXISTS idx_profiles_is_super_admin ON profiles(is_super_admin);

-- Departments table indexes
CREATE INDEX IF NOT EXISTS idx_departments_company_id ON departments(company_id);

-- Managers table indexes
CREATE INDEX IF NOT EXISTS idx_managers_company_id ON managers(company_id);
CREATE INDEX IF NOT EXISTS idx_managers_department_id ON managers(department_id);

-- Payment requests indexes
CREATE INDEX IF NOT EXISTS idx_payment_requests_company_id ON payment_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_plan_id ON payment_requests(plan_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_current_plan_id ON payment_requests(current_plan_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON payment_requests(status);

-- Invoices indexes
CREATE INDEX IF NOT EXISTS idx_invoices_company_id ON invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_payment_request_id ON invoices(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_invoices_plan_id ON invoices(plan_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

-- WhatsApp instances indexes
CREATE INDEX IF NOT EXISTS idx_whatsapp_instances_company_id ON whatsapp_instances(company_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_instances_status ON whatsapp_instances(status);

-- WhatsApp queue indexes
CREATE INDEX IF NOT EXISTS idx_whatsapp_queue_company_id ON whatsapp_queue(company_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_queue_instance_id ON whatsapp_queue(instance_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_queue_visitor_id ON whatsapp_queue(visitor_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_queue_status ON whatsapp_queue(status);

-- Message logs indexes
CREATE INDEX IF NOT EXISTS idx_message_logs_company_id ON message_logs(company_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_visitor_id ON message_logs(visitor_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_instance_id ON message_logs(instance_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_created_at ON message_logs(created_at);

-- Message templates indexes
CREATE INDEX IF NOT EXISTS idx_message_templates_company_id ON message_templates(company_id);
CREATE INDEX IF NOT EXISTS idx_message_templates_type ON message_templates(type);
CREATE INDEX IF NOT EXISTS idx_message_templates_channel ON message_templates(channel);

-- Campaigns indexes
CREATE INDEX IF NOT EXISTS idx_campaigns_company_id ON campaigns(company_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_by ON campaigns(created_by);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);

-- Company plans indexes
CREATE INDEX IF NOT EXISTS idx_company_plans_company_id ON company_plans(company_id);
CREATE INDEX IF NOT EXISTS idx_company_plans_plan_id ON company_plans(plan_id);

-- SMTP settings indexes
CREATE INDEX IF NOT EXISTS idx_smtp_settings_company_id ON smtp_settings(company_id);

-- User invitations indexes
CREATE INDEX IF NOT EXISTS idx_user_invitations_company_id ON user_invitations(company_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_email ON user_invitations(email);
CREATE INDEX IF NOT EXISTS idx_user_invitations_status ON user_invitations(status);

-- Visit history indexes
CREATE INDEX IF NOT EXISTS idx_visit_history_visitor_id ON visit_history(visitor_id);
CREATE INDEX IF NOT EXISTS idx_visit_history_company_id ON visit_history(company_id);
CREATE INDEX IF NOT EXISTS idx_visit_history_created_at ON visit_history(created_at);

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- ============================================================================
-- PART 3: CLEANUP - REMOVE DUPLICATE INDEX
-- ============================================================================

-- Remove duplicate index on whatsapp_instances (keep unique_company_instance)
DROP INDEX IF EXISTS idx_one_instance_per_company;

-- ============================================================================
-- PART 4: ADD SEARCH_PATH TO CRITICAL FUNCTIONS
-- ============================================================================

-- Update critical functions to have fixed search_path
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_super_admin = true
  );
END;
$$;

CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  company_uuid uuid;
BEGIN
  SELECT company_id INTO company_uuid
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN company_uuid;
END;
$$;

-- ============================================================================
-- VERIFICATION QUERIES (commented out - for manual testing)
-- ============================================================================

-- Verify RLS policies
-- SELECT schemaname, tablename, policyname FROM pg_policies 
-- WHERE tablename IN ('campaigns', 'notifications', 'visit_history');

-- Verify indexes
-- SELECT tablename, indexname FROM pg_indexes 
-- WHERE schemaname = 'public' AND tablename IN ('visitors', 'profiles', 'managers');

-- Check for remaining unindexed foreign keys
-- SELECT tc.table_name, kcu.column_name
-- FROM information_schema.table_constraints tc
-- JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
-- WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public';
