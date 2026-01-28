-- Add approved_at and rejected_at timestamps to visitors table
-- This allows tracking when a visitor was approved or rejected

ALTER TABLE visitors 
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP WITH TIME ZONE;

-- Create index for faster queries on approval status
CREATE INDEX IF NOT EXISTS idx_visitors_approved_at ON visitors(approved_at) WHERE approved_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_visitors_rejected_at ON visitors(rejected_at) WHERE rejected_at IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN visitors.approved_at IS 'Timestamp when visitor was approved by manager (automatically triggers check-in)';
COMMENT ON COLUMN visitors.rejected_at IS 'Timestamp when visitor was rejected by manager';

