-- Item 1: Subdomain Validation - Remove special characters
-- Only allow alphanumeric characters and hyphens

-- Function to sanitize subdomain
CREATE OR REPLACE FUNCTION sanitize_subdomain(subdomain TEXT)
RETURNS TEXT AS $$
BEGIN
  -- Remove all characters except alphanumeric and hyphens
  -- Convert to lowercase
  RETURN lower(regexp_replace(subdomain, '[^a-zA-Z0-9-]', '', 'g'));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Add CHECK constraint to companies table
ALTER TABLE companies
DROP CONSTRAINT IF EXISTS companies_subdomain_format_check;

ALTER TABLE companies
ADD CONSTRAINT companies_subdomain_format_check
CHECK (subdomain ~ '^[a-z0-9-]+$');

-- Sanitize existing subdomains
UPDATE companies
SET subdomain = sanitize_subdomain(subdomain)
WHERE subdomain IS NOT NULL
  AND subdomain !~ '^[a-z0-9-]+$';

-- Create trigger to auto-sanitize subdomains on insert/update
CREATE OR REPLACE FUNCTION trigger_sanitize_subdomain()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.subdomain IS NOT NULL THEN
    NEW.subdomain := sanitize_subdomain(NEW.subdomain);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS sanitize_subdomain_trigger ON companies;

CREATE TRIGGER sanitize_subdomain_trigger
  BEFORE INSERT OR UPDATE OF subdomain ON companies
  FOR EACH ROW
  EXECUTE FUNCTION trigger_sanitize_subdomain();

-- Add comment
COMMENT ON CONSTRAINT companies_subdomain_format_check ON companies IS 
  'Ensures subdomain only contains lowercase alphanumeric characters and hyphens';
