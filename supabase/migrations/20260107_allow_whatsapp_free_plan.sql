-- Migration: Allow 1 WhatsApp instance on the free plan
UPDATE public.plans 
SET has_whatsapp = true 
WHERE price = 0 OR name = 'Grátis';

-- Log change
INSERT INTO public.system_settings (key, value, description)
VALUES ('whatsapp_free_plan_enabled', 'true'::jsonb, 'Permitir WhatsApp no plano grátis')
ON CONFLICT (key) DO UPDATE SET value = 'true'::jsonb;
