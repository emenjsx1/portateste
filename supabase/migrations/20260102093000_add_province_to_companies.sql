-- Migration to add province column to companies
ALTER TABLE companies ADD COLUMN IF NOT EXISTS province TEXT;
