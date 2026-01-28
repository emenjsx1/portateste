-- ============================================================================
-- PORTACONTROL - MIGRAÇÕES DE SISTEMA
-- Execute este script no Supabase Dashboard → SQL Editor
-- ============================================================================

-- MIGRAÇÃO 1: Validação de Subdomínios
-- ============================================================================

-- Function to sanitize subdomain
CREATE OR REPLACE FUNCTION sanitize_subdomain(subdomain TEXT)
RETURNS TEXT AS $$
BEGIN
  -- Remove all characters except alphanumeric and hyphens
  -- Convert to lowercase
  RETURN lower(regexp_replace(subdomain, '[^a-zA-Z0-9-]', '', 'g'));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Add CHECK constraint to companies table
ALTER TABLE companies
DROP CONSTRAINT IF EXISTS companies_subdomain_format_check;

ALTER TABLE companies
ADD CONSTRAINT companies_subdomain_format_check
CHECK (subdomain ~ '^[a-z0-9-]+$');

-- Sanitize existing subdomains
UPDATE companies
SET subdomain = sanitize_subdomain(subdomain)
WHERE subdomain IS NOT NULL
  AND subdomain !~ '^[a-z0-9-]+$';

-- Create trigger to auto-sanitize subdomains on insert/update
CREATE OR REPLACE FUNCTION trigger_sanitize_subdomain()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.subdomain IS NOT NULL THEN
    NEW.subdomain := sanitize_subdomain(NEW.subdomain);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS sanitize_subdomain_trigger ON companies;

CREATE TRIGGER sanitize_subdomain_trigger
  BEFORE INSERT OR UPDATE OF subdomain ON companies
  FOR EACH ROW
  EXECUTE FUNCTION trigger_sanitize_subdomain();

COMMENT ON CONSTRAINT companies_subdomain_format_check ON companies IS 
  'Ensures subdomain only contains lowercase alphanumeric characters and hyphens';

-- ============================================================================
-- MIGRAÇÃO 2: Melhorias de Perfil (Avatar)
-- ============================================================================

-- Add avatar_url column to profiles table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'avatar_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN avatar_url TEXT;
  END IF;
END $$;

-- Create storage bucket for user avatars if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for avatars bucket
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
CREATE POLICY "Users can upload their own avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Users can update their own avatar"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
CREATE POLICY "Users can delete their own avatar"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Avatars are publicly accessible" ON storage.objects;
CREATE POLICY "Avatars are publicly accessible"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'avatars');

COMMENT ON COLUMN profiles.avatar_url IS 'URL to user avatar image stored in Supabase Storage';

-- ============================================================================
-- MIGRAÇÃO 3: Aprovações Automáticas via Pagamento
-- ============================================================================

-- Function to check if company has valid payment and auto-approve
CREATE OR REPLACE FUNCTION auto_approve_company_on_payment()
RETURNS TRIGGER AS $$
BEGIN
  -- If payment request is approved, auto-approve the company
  IF NEW.status = 'approved' AND OLD.status != 'approved' THEN
    UPDATE companies
    SET 
      status = 'active',
      updated_at = NOW()
    WHERE id = NEW.company_id
      AND status = 'pending';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on payment_requests table
DROP TRIGGER IF EXISTS auto_approve_company_trigger ON payment_requests;

CREATE TRIGGER auto_approve_company_trigger
  AFTER UPDATE OF status ON payment_requests
  FOR EACH ROW
  WHEN (NEW.status = 'approved')
  EXECUTE FUNCTION auto_approve_company_on_payment();

-- Auto-approve existing companies with approved payments
UPDATE companies c
SET 
  status = 'active',
  updated_at = NOW()
WHERE c.status = 'pending'
  AND EXISTS (
    SELECT 1 FROM payment_requests pr
    WHERE pr.company_id = c.id
      AND pr.status = 'approved'
    LIMIT 1
  );

COMMENT ON FUNCTION auto_approve_company_on_payment() IS 
  'Automatically approves companies when their payment is approved, removing need for manual approval';

-- ============================================================================
-- MIGRAÇÃO 4: Configuração de Storage para Documentos
-- ============================================================================

-- Create storage bucket for company documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-documents', 'company-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Create storage bucket for visitor documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('visitor-documents', 'visitor-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Create public bucket for company QR codes
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-qrcodes', 'company-qrcodes', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for company documents
DROP POLICY IF EXISTS "Company users can upload documents" ON storage.objects;
CREATE POLICY "Company users can upload documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'company-documents' AND
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.company_id::text = (storage.foldername(name))[1]
  )
);

DROP POLICY IF EXISTS "Company users can view their documents" ON storage.objects;
CREATE POLICY "Company users can view their documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'company-documents' AND
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.company_id::text = (storage.foldername(name))[1]
  )
);

-- RLS policies for visitor documents
DROP POLICY IF EXISTS "Company users can upload visitor documents" ON storage.objects;
CREATE POLICY "Company users can upload visitor documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'visitor-documents' AND
  EXISTS (
    SELECT 1 FROM profiles p
    JOIN visitors v ON v.company_id = p.company_id
    WHERE p.id = auth.uid()
      AND v.id::text = (storage.foldername(name))[1]
  )
);

DROP POLICY IF EXISTS "Company users can view visitor documents" ON storage.objects;
CREATE POLICY "Company users can view visitor documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'visitor-documents' AND
  EXISTS (
    SELECT 1 FROM profiles p
    JOIN visitors v ON v.company_id = p.company_id
    WHERE p.id = auth.uid()
      AND v.id::text = (storage.foldername(name))[1]
  )
);

-- RLS policies for company QR codes (public)
DROP POLICY IF EXISTS "Anyone can view company QR codes" ON storage.objects;
CREATE POLICY "Anyone can view company QR codes"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'company-qrcodes');

DROP POLICY IF EXISTS "Company users can upload QR codes" ON storage.objects;
CREATE POLICY "Company users can upload QR codes"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'company-qrcodes' AND
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.company_id::text = (storage.foldername(name))[1]
  )
);

-- ============================================================================
-- FIM DAS MIGRAÇÕES
-- ============================================================================

-- Verificar se tudo foi aplicado corretamente
SELECT 'Migrações aplicadas com sucesso!' as status;
