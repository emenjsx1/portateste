-- Add new currency columns to plans table
ALTER TABLE plans 
ADD COLUMN IF NOT EXISTS price_eur DECIMAL(10, 2),
ADD COLUMN IF NOT EXISTS price_brl DECIMAL(10, 2),
ADD COLUMN IF NOT EXISTS price_zar DECIMAL(10, 2);

-- Optional: Update existing plans with some default values to avoid nulls breaking UI if not handled
-- Ideally these should be set manually, but setting them to USD equivalent or 0 is safe for now.
-- We will handle NULLs in frontend.
