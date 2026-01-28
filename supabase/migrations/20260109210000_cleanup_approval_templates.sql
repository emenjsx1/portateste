-- Clean up old/duplicate approval templates and ensure only the correct ones exist
-- This migration fixes the issue where old templates with incorrect formatting were being used

-- Delete old templates that may have incorrect formatting
DELETE FROM message_templates 
WHERE name IN (
    'Solicitação de Aprovação de Visita (WhatsApp)',
    'Solicitação de Aprovação de Visita (Email)',
    'Email Pedido Aprovação',
    'WhatsApp Pedido Aprovação',
    'Email Alerta Entrada (Admin)',
    'WhatsApp Alerta Entrada (Admin)'
);

-- Ensure the correct templates exist with proper formatting
-- Manager Approval Request - Email
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 
    'manager_approval_request_email', 
    '🔴 Ação Necessária: Novo Visitante Aguardando - {visitor_name}', 
    '<p>Olá <strong>{manager_name}</strong>,</p><p>O visitante <strong>{visitor_name}</strong> (Empresa: <strong>{visitor_company}</strong>) deseja entrar no departamento <strong>{department_name}</strong>.</p><p><strong>Motivo:</strong> {notes}</p><p>Para aprovar ou rejeitar a entrada, clique no link abaixo:</p><p><a href="{approval_link}" style="background-color:#000;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;">GERIR VISITA (APROVAR/RECUSAR)</a></p><p>Obrigado.</p>', 
    'email', 
    'approval_request', 
    true, 
    'approval_request'
WHERE NOT EXISTS (
    SELECT 1 FROM message_templates 
    WHERE name = 'manager_approval_request_email'
);

-- Manager Approval Request - WhatsApp
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 
    'manager_approval_request_whatsapp', 
    null, 
    '🔴 *Novo Visitante Aguardando Aprovação* 🔴

👤 *Visitante:* {visitor_name}
🏢 *Empresa:* {visitor_company}
🏛️ *Departamento:* {department_name}
📝 *Motivo:* {notes}

Para aprovar ou recusar, acesse: {approval_link}

Obrigado.', 
    'whatsapp', 
    'approval_request', 
    true, 
    'approval_request'
WHERE NOT EXISTS (
    SELECT 1 FROM message_templates 
    WHERE name = 'manager_approval_request_whatsapp'
);

-- Admin Alert - WhatsApp
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 
    'admin_new_visitor_alert_whatsapp', 
    null, 
    '🔔 *Novo Registo de Visitante* 

👤 {visitor_name} registou-se para visitar {department_name}.
⏳ Estado: Aguardando aprovação de {manager_name}.', 
    'whatsapp', 
    'admin_notification', 
    true, 
    'admin_notification'
WHERE NOT EXISTS (
    SELECT 1 FROM message_templates 
    WHERE name = 'admin_new_visitor_alert_whatsapp'
);

-- Visitor Registration Pending - Email
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 
    'visitor_registration_pending_email', 
    'Recebemos o seu registo - Aguarde Aprovação', 
    '<p>Olá <strong>{visitor_name}</strong>,</p><p>O seu registo para visitar a <strong>{company_name}</strong> foi recebido.</p><p>Estado: <strong>Aguardando Aprovação</strong></p><p>Você será notificado assim que o gestor {manager_name} aprovar a sua entrada.</p>', 
    'email', 
    'new_visitor', 
    true, 
    'new_visitor'
WHERE NOT EXISTS (
    SELECT 1 FROM message_templates 
    WHERE name = 'visitor_registration_pending_email'
);
