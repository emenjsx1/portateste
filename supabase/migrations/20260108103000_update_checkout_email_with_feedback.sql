-- Update default Check-out Email Template to include Feedback Link
UPDATE message_templates
SET content = 'Olá {visitor_name},

Agradecemos a sua visita à {company_name}.
Esperamos que tenha sido uma experiência positiva.

Gostaríamos de saber a sua opinião. Por favor, dedique um momento para avaliar sua visita:
{feedback_link}

Esperamos vê-lo novamente em breve!

Atenciosamente,
{company_name}'
WHERE (category = 'check_out' OR type = 'check_out') 
  AND channel = 'email' 
  AND company_id IS NULL;

-- Also update WhatsApp Check-out Template just in case
UPDATE message_templates
SET content = 'Olá *{visitor_name}*! 👋

Obrigado por nos visitar na *{company_name}*.
Esperamos que tudo tenha corrido bem!

Gostaríamos do seu feedback:
{feedback_link}

Até a próxima!
_{company_name}_'
WHERE (category = 'check_out' OR type = 'check_out') 
  AND channel = 'whatsapp' 
  AND company_id IS NULL;
