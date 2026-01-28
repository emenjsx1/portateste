
-- Add support for media messages
ALTER TABLE public.message_logs 
ADD COLUMN IF NOT EXISTS media_url text,
ADD COLUMN IF NOT EXISTS message_type text DEFAULT 'text';

-- Create storage bucket for chat attachments if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-attachments', 'chat-attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to chat-attachments
CREATE POLICY "authenticated_uploads"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'chat-attachments');

-- Allow public access to view chat attachments
CREATE POLICY "public_view"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'chat-attachments');
