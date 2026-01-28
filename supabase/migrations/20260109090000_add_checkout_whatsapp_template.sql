-- Add default WhatsApp Check-in Template

INSERT INTO public.message_templates (
    name,
    subject,
    content,
    channel,
    category,
    is_default,
    is_active,
    company_id
) VALUES (
    'Check-in (WhatsApp)',
    NULL,
    'Olá {visitor_name}! 👋 Seu check-in na {company_name} foi realizado com sucesso. Estamos felizes em recebê-lo! Se precisar de algo, conte conosco.',
    'whatsapp',
    'check-in',
    true,
    true,
    NULL
);
