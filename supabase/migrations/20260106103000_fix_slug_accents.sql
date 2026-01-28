-- Migration to fix accent handling in company slugs
-- 1. Correct character mapping in slug generation (ç -> c, etc)
CREATE OR REPLACE FUNCTION public.generate_company_slug(company_name text)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- First, convert to lowercase
  base_slug := lower(company_name);
  
  -- Manual accent removal for common Portuguese characters
  base_slug := regexp_replace(base_slug, '[áàâãä]', 'a', 'g');
  base_slug := regexp_replace(base_slug, '[éèêë]', 'e', 'g');
  base_slug := regexp_replace(base_slug, '[íìîï]', 'i', 'g');
  base_slug := regexp_replace(base_slug, '[óòôõö]', 'o', 'g');
  base_slug := regexp_replace(base_slug, '[úùûü]', 'u', 'g');
  base_slug := regexp_replace(base_slug, '[ç]', 'c', 'g');
  base_slug := regexp_replace(base_slug, '[ñ]', 'n', 'g');
  
  -- Now remove non-alphanumeric (except hyphens)
  base_slug := regexp_replace(base_slug, '[^a-z0-9]+', '-', 'g');
  
  -- Trim hyphens from both ends
  base_slug := trim(both '-' from base_slug);
  
  -- Limit length
  base_slug := substring(base_slug from 1 for 50);
  
  -- Ensure uniqueness
  final_slug := base_slug;
  WHILE EXISTS (SELECT 1 FROM public.companies WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || lpad(counter::text, 2, '0');
  END LOOP;
  
  RETURN final_slug;
END;
$function$;
