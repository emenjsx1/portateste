-- Safely add values to the enum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type JOIN pg_enum ON pg_type.oid = pg_enum.enumtypid WHERE typname = 'visitor_status' AND enumlabel = 'rejected') THEN
        ALTER TYPE visitor_status ADD VALUE 'rejected';
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type JOIN pg_enum ON pg_type.oid = pg_enum.enumtypid WHERE typname = 'visitor_status' AND enumlabel = 'expired') THEN
        ALTER TYPE visitor_status ADD VALUE 'expired';
    END IF;
END $$;

ALTER TABLE visitors DROP CONSTRAINT IF EXISTS visitors_status_check;

-- Templates Insert using WHERE NOT EXISTS
INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_registration_pending_email', 'Recebemos o seu registo - Aguarde Aprovação', '<p>Olá {visitor_name},</p><p>O seu registo para visitar a <strong>{company_name}</strong> foi recebido.</p><p>Estado: <strong>Aguardando Aprovação</strong></p><p>Você será notificado assim que o gestor {manager_name} aprovar a sua entrada.</p>', 'email', 'new_visitor', true, 'new_visitor'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_registration_pending_email');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'manager_approval_request_email', '🔴 Ação Necessária: Novo Visitante Aguardando - {visitor_name}', '<p>Olá {manager_name},</p><p>O visitante <strong>{visitor_name}</strong> ({visitor_company}) acaba de se registar para visitar você/seu departamento ({department_name}).</p><p>Motivo: {notes}</p><p><strong>Ação Requerida:</strong></p><p><a href="{approval_link}" style="background-color:#000;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;">GERIR VISITA (APROVAR/RECUSAR)</a></p>', 'email', 'approval_request', true, 'approval_request'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'manager_approval_request_email');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'manager_approval_request_whatsapp', null, '🔴 *Novo Visitante Aguardando Aprovação* 🔴\n\n👤 *Visitante:* {visitor_name}\n🏢 *Empresa:* {visitor_company}\n📝 *Motivo:* {notes}\n\nPara aprovar ou recusar, acesse: {approval_link}', 'whatsapp', 'approval_request', true, 'approval_request'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'manager_approval_request_whatsapp');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_approved_email', '✅ Entrada Aprovada - {company_name}', '<p>Olá {visitor_name},</p><p>A sua visita foi <strong>APROVADA</strong> por {manager_name}.</p><p>Por favor, dirija-se à recepção e apresente o seguinte código QR para Check-in:</p><div style="text-align:center;padding:20px;background:#f0f0f0;margin:20px;"><img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data={qr_code}" alt="QR Code" /><br/><strong>{qr_code}</strong></div>', 'email', 'visitor_approved', true, 'visitor_approved'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_approved_email');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_approved_whatsapp', null, '✅ *Visita Aprovada!* \n\nOlá {visitor_name}, sua entrada na *{company_name}* foi autorizada por {manager_name}.\n\nApresente este código na recepção: *{qr_code}*', 'whatsapp', 'visitor_approved', true, 'visitor_approved'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_approved_whatsapp');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_rejected_email', '❌ Visita Não Autorizada - {company_name}', '<p>Olá {visitor_name},</p><p>Infelizmente a sua solicitação de visita à <strong>{company_name}</strong> não foi aprovada neste momento.</p><p><strong>Motivo:</strong> {rejection_reason}</p><p>Se acredita que isto é um erro, por favor entre em contacto com {manager_name} diretamente.</p>', 'email', 'visitor_rejected', true, 'visitor_rejected'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_rejected_email');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'admin_new_visitor_alert_whatsapp', null, '🔔 *Novo Registo de Visitante* \n\n👤 {visitor_name} registou-se para visitar {department_name}.\n⏳ Estado: Aguardando aprovação de {manager_name}.', 'whatsapp', 'admin_notification', true, 'new_visitor'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'admin_new_visitor_alert_whatsapp');

INSERT INTO message_templates (name, subject, content, channel, type, is_active, category)
SELECT 'visitor_feedback_request_email', '⭐⭐⭐⭐⭐ Como foi a sua visita?', '<p>Olá {visitor_name},</p><p>Obrigado por visitar a <strong>{company_name}</strong>.</p><p>Gostaríamos de saber como foi a sua experiência.</p><p><a href="{feedback_link}" style="background-color:#007bff;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;">Avaliar Visita</a></p>', 'email', 'check_out', true, 'check_out'
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'visitor_feedback_request_email');
