-- 1. Create user_invitations table
CREATE TABLE IF NOT EXISTS public.user_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  role app_role NOT NULL,
  invited_by UUID REFERENCES auth.users(id),
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ DEFAULT now(),
  accepted_at TIMESTAMPTZ
);

-- 2. Add slug column to companies table
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- 3. Function to generate unique company slug
CREATE OR REPLACE FUNCTION public.generate_company_slug(company_name TEXT)
RETURNS TEXT AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- Convert to lowercase, replace non-alphanumeric with hyphens
  base_slug := lower(regexp_replace(company_name, '[^a-zA-Z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  
  -- Limit to 50 characters
  base_slug := substring(base_slug from 1 for 50);
  final_slug := base_slug;
  
  -- Check for uniqueness, add counter if needed
  WHILE EXISTS (SELECT 1 FROM public.companies WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || lpad(counter::text, 2, '0');
  END LOOP;
  
  RETURN final_slug;
END;
$$ LANGUAGE plpgsql;

-- 4. Trigger function to auto-generate slug
CREATE OR REPLACE FUNCTION public.set_company_slug()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := generate_company_slug(NEW.name);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Create trigger
DROP TRIGGER IF EXISTS trigger_set_company_slug ON public.companies;
CREATE TRIGGER trigger_set_company_slug
  BEFORE INSERT OR UPDATE ON public.companies
  FOR EACH ROW
  WHEN (NEW.slug IS NULL)
  EXECUTE FUNCTION set_company_slug();

-- 6. Generate slugs for existing companies
UPDATE public.companies 
SET slug = generate_company_slug(name) 
WHERE slug IS NULL;

-- 7. RLS for user_invitations
ALTER TABLE public.user_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view invitations" ON public.user_invitations
  FOR SELECT
  USING (
    company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can manage invitations" ON public.user_invitations
  FOR ALL
  USING (
    company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = ANY(ARRAY['admin'::app_role, 'manager'::app_role]))
  )
  WITH CHECK (
    company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = ANY(ARRAY['admin'::app_role, 'manager'::app_role]))
  );

-- 8. Clean up duplicate templates (keep most recent per category/channel)
DELETE FROM public.templates t1
USING public.templates t2
WHERE t1.category = t2.category
  AND t1.channel = t2.channel
  AND t1.created_at < t2.created_at;

-- 9. Add unique constraint to prevent future duplicates
ALTER TABLE public.templates 
DROP CONSTRAINT IF EXISTS unique_category_channel;

ALTER TABLE public.templates 
ADD CONSTRAINT unique_category_channel 
UNIQUE (category, channel);

-- 10. Create index for faster slug lookups
CREATE INDEX IF NOT EXISTS idx_companies_slug ON public.companies(slug);
CREATE INDEX IF NOT EXISTS idx_invitations_token ON public.user_invitations(token);
CREATE INDEX IF NOT EXISTS idx_invitations_status ON public.user_invitations(status, expires_at);
