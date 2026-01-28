-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('avatars', 'avatars', true),
  ('logos', 'logos', true),
  ('company-documents', 'company-documents', false),
  ('visitor-documents', 'visitor-documents', false),
  ('media', 'media', true),
  ('company-qrcodes', 'company-qrcodes', true)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- Policy to allow authenticated uploads to avatars
CREATE POLICY "Avatar Uploads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars');
CREATE POLICY "Avatar Updates" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars');
CREATE POLICY "Avatar Select" ON storage.objects FOR SELECT TO public USING (bucket_id = 'avatars');

-- Policy for public company logos
CREATE POLICY "Logos Uploads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'logos');
CREATE POLICY "Logos Updates" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'logos');
CREATE POLICY "Logos Select" ON storage.objects FOR SELECT TO public USING (bucket_id = 'logos');

-- Policy for company documents (private, only company members)
-- Depending on requirements, we might need specific RLS. For now, authenticated users can upload.
CREATE POLICY "Company Docs Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'company-documents');
CREATE POLICY "Company Docs Select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'company-documents');

-- Policy for visitor documents
CREATE POLICY "Visitor Docs Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'visitor-documents');
CREATE POLICY "Visitor Docs Select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'visitor-documents');

-- Policy for media (public)
CREATE POLICY "Media Public" ON storage.objects FOR SELECT TO public USING (bucket_id = 'media');
CREATE POLICY "Media Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'media');

-- Policy for QR Codes
CREATE POLICY "QR Public" ON storage.objects FOR SELECT TO public USING (bucket_id = 'company-qrcodes');
CREATE POLICY "QR Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'company-qrcodes');
