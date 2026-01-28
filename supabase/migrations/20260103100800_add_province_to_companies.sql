-- Migration to add province column
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS province TEXT;
