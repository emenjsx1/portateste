-- Item 14: Document Management - Configure storage buckets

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
