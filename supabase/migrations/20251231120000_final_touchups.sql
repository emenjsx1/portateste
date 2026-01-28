-- 1. Create whatsapp_queue table (if not exists)
CREATE TABLE IF NOT EXISTS public.whatsapp_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  instance_id UUID NOT NULL REFERENCES public.whatsapp_instances(id) ON DELETE CASCADE,
  visitor_id UUID REFERENCES public.visitors(id) ON DELETE SET NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error_message TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID
);

-- Enable RLS for whatsapp_queue
ALTER TABLE public.whatsapp_queue ENABLE ROW LEVEL SECURITY;

-- RLS Policies for whatsapp_queue
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can view company queue') THEN
        CREATE POLICY "Users can view company queue" ON public.whatsapp_queue FOR SELECT USING (company_id = get_user_company_id(auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can insert to company queue') THEN
        CREATE POLICY "Users can insert to company queue" ON public.whatsapp_queue FOR INSERT WITH CHECK (company_id = get_user_company_id(auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can update company queue') THEN
        CREATE POLICY "Users can update company queue" ON public.whatsapp_queue FOR UPDATE USING (company_id = get_user_company_id(auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can delete company queue') THEN
        CREATE POLICY "Users can delete company queue" ON public.whatsapp_queue FOR DELETE USING (company_id = get_user_company_id(auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Super admins can manage all queue') THEN
        CREATE POLICY "Super admins can manage all queue" ON public.whatsapp_queue FOR ALL USING (is_super_admin(auth.uid()));
    END IF;
END $$;

-- Enable Realtime for whatsapp_queue
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE tablename = 'whatsapp_queue') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_queue;
    END IF;
END $$;

-- 2. Create Storage Buckets
-- Buckets: documents, logos, avatars
INSERT INTO storage.buckets (id, name, public) 
VALUES 
  ('documents', 'documents', true),
  ('logos', 'logos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Storage Policies
-- Documents
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow public uploads to documents') THEN
        CREATE POLICY "Allow public uploads to documents" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'documents');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow public viewing of documents') THEN
        CREATE POLICY "Allow public viewing of documents" ON storage.objects FOR SELECT TO public USING (bucket_id = 'documents');
    END IF;
END $$;

-- Logos
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow public viewing of logos') THEN
        CREATE POLICY "Allow public viewing of logos" ON storage.objects FOR SELECT TO public USING (bucket_id = 'logos');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow auth uploads of logos') THEN
        CREATE POLICY "Allow auth uploads of logos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'logos');
    END IF;
END $$;

-- Avatars
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow public viewing of avatars') THEN
        CREATE POLICY "Allow public viewing of avatars" ON storage.objects FOR SELECT TO public USING (bucket_id = 'avatars');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow auth uploads of avatars') THEN
        CREATE POLICY "Allow auth uploads of avatars" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars');
    END IF;
END $$;
