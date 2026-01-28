-- Add document photo column
ALTER TABLE public.visitors 
ADD COLUMN IF NOT EXISTS document_photo_url TEXT;

-- Create storage bucket for documents
INSERT INTO storage.buckets (id, name, public) 
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO NOTHING;

-- Policy to allow public uploads to documents bucket (for Kiosk/Public Check-in)
CREATE POLICY "Allow public uploads to documents"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'documents');

-- Policy to allow public viewing of documents (or restrict to authenticated if preferred, but public easier for now)
CREATE POLICY "Allow public viewing of documents"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'documents');
