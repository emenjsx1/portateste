-- Migration to add missing company settings columns
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS require_document BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS auto_checkout BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS max_visit_hours INTEGER DEFAULT 24;
