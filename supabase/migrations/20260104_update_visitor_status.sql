-- Add new values to the visitor_status enum
-- We must run these in separate transactions or blocks if possible, but PG allows ADD VALUE inside a transaction block in newer versions (12+).
-- However, safe way is:

ALTER TYPE "public"."visitor_status" ADD VALUE IF NOT EXISTS 'approved';
ALTER TYPE "public"."visitor_status" ADD VALUE IF NOT EXISTS 'rejected';

-- Verify functionality
COMMIT;
