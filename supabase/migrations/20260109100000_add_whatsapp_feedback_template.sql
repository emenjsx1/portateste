-- Add WhatsApp Feedback Request Template
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_feedback_request_whatsapp', null, '👋 Olá {visitor_name}, obrigado pela visita à *{company_name}*! \n\nGostaríamos muito de saber a sua opinião. \nAvalie aqui: {feedback_link}', 'whatsapp', 'check_out', true, 'check_out'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_feedback_request_whatsapp');
