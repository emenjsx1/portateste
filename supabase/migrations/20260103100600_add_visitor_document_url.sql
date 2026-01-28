-- Migration to add document_url to visitors table
ALTER TABLE public.visitors 
ADD COLUMN IF NOT EXISTS document_url TEXT;

-- We keep document_number for now but it will be optional in the UI
