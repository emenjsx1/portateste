-- Update 'Profissional' plan defaults
UPDATE public.plans
SET 
    price = 1500,
    departments_limit = 1,
    users_limit = 5,
    visitors_limit = 1000,
    has_whatsapp = true,
    has_email_campaigns = true,
    has_reports = true,
    has_api = false,
    description = 'Ideal para pequenas empresas em crescimento.',
    is_active = true
WHERE name = 'Profissional';

-- Update 'Enterprise' plan defaults
UPDATE public.plans
SET 
    price = 3500,
    departments_limit = -1, -- Unlimited
    users_limit = -1, -- Unlimited
    visitors_limit = -1, -- Unlimited
    has_whatsapp = true,
    has_email_campaigns = true,
    has_reports = true,
    has_api = true,
    description = 'Solução completa para grandes organizações.',
    is_active = true
WHERE name = 'Enterprise';

-- Ensure 'Basic' or 'Gratuito' exists/updates if needed (Optional, but good for consistency)
UPDATE public.plans
SET 
    price = 0,
    departments_limit = 1,
    users_limit = 2,
    visitors_limit = 100,
    has_whatsapp = false,
    has_email_campaigns = false,
    has_reports = false,
    has_api = false,
    description = 'Para quem está a começar.',
    is_active = true
WHERE name = 'Gratuito' OR name = 'Básico';
