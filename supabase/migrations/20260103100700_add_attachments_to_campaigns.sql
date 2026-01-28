-- Migration to add attachments column
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.message_templates 
ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

-- Ensure RLS is updated if needed (usually columns don't need explicit RLS changes if the table already has it)
