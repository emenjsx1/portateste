-- Add Approval Request and Company Check-in Templates
-- Uses WHERE NOT EXISTS to avoid errors since there is no unique constraint on (name, company_id)

-- Approval Request (Manager) - EMAIL
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
SELECT 'Email Pedido Aprovação', 'Pedido de Aprovação de Visita', 'Olá {manager_name},

O visitante {visitor_name} solicitou entrada para o departamento {department_name}.
Motivo: {notes}

Por favor, clique no link abaixo para aprovar ou rejeitar a entrada:
{approval_link}

Obrigado,
{company_name}', 'email', 'approval_request', true, true, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM public.message_templates WHERE name = 'Email Pedido Aprovação' AND company_id IS NULL
);

-- Approval Request (Manager) - WHATSAPP
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
SELECT 'WhatsApp Pedido Aprovação', NULL, '🔔 *Pedido de Aprovação* 🔔

Olá {manager_name},
O visitante *{visitor_name}* aguarda autorização.

🏢 Dept: {department_name}
📝 Motivo: {notes}

Aprovar/Rejeitar:
{approval_link}

_{company_name}_', 'whatsapp', 'approval_request', true, true, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM public.message_templates WHERE name = 'WhatsApp Pedido Aprovação' AND company_id IS NULL
);

-- Check-in Company (Owner/Admin) - EMAIL
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
SELECT 'Email Alerta Entrada (Admin)', 'Nova Entrada Registada', 'Olá Admin,

Um novo check-in foi realizado.
Visitante: {visitor_name}
Empresa: {visitor_company}
Destino: {department_name} (Responsável: {manager_name})
Data: Now

{company_name}', 'email', 'check_in_company', true, true, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM public.message_templates WHERE name = 'Email Alerta Entrada (Admin)' AND company_id IS NULL
);

-- Check-in Company (Owner/Admin) - WHATSAPP
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
SELECT 'WhatsApp Alerta Entrada (Admin)', NULL, '📥 *Nova Entrada* 📥

👤 {visitor_name}
🏢 {visitor_company}
📍 {department_name}
👨‍💼 {manager_name}

_{company_name}_', 'whatsapp', 'check_in_company', true, true, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM public.message_templates WHERE name = 'WhatsApp Alerta Entrada (Admin)' AND company_id IS NULL
);
