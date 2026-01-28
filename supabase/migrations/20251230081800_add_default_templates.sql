-- Adicionar templates padrão para todas as categorias
-- Criando templates para email e whatsapp em todas as 10 categorias

INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
VALUES
  -- Sala de Espera - Email
  ('Email Sala de Espera', 'Aguarde um momento', 'Olá {visitor_name},

Informamos que {manager_name} está a caminho.
Por favor aguarde na sala de espera.

Obrigado,
{company_name}', 'email', 'sala-espera', true, true, NULL),
  
  -- Sala de Espera - WhatsApp
  ('WhatsApp Sala de Espera', NULL, 'Olá *{visitor_name}*!

{manager_name} está a caminho 🚶
Por favor aguarde na sala de espera.

_{company_name}_', 'whatsapp', 'sala-espera', true, true, NULL),
  
  -- Segurança - Email
  ('Email Instruções Segurança', 'Instruções de Segurança', 'Prezado(a) {visitor_name},

Para sua segurança:
- Use o crachá de visitante em local visível
- Não transite em áreas restritas
- Em caso de emergência, siga as instruções da equipe

Obrigado,
{company_name}', 'email', 'seguranca', true, true, NULL),
  
  -- Segurança - WhatsApp  
  ('WhatsApp Instruções Segurança', NULL, '⚠️ *Instruções de Segurança* ⚠️

Olá {visitor_name},

✅ Use o crachá em local visível
❌ Não transite em áreas restritas
🆘 Em emergência, siga instruções da equipe

_{company_name}_', 'whatsapp', 'seguranca', true, true, NULL),
  
  -- Follow-up - Email
  ('Email Follow-up', 'Foi um prazer recebê-lo(a)', 'Olá {visitor_name},

Esperamos que sua visita à {company_name} tenha sido produtiva.
Estamos à disposição para qualquer necessidade.

Atenciosamente,
{company_name}', 'email', 'follow-up', true, true, NULL),
  
  -- Follow-up - WhatsApp
  ('WhatsApp Follow-up', NULL, 'Olá {visitor_name}! 👋

Foi ótimo recebê-lo(a) na *{company_name}*.
Esperamos que tudo tenha corrido bem! 😊

Estamos à disposição.
_{company_name}_', 'whatsapp', 'follow-up', true, true, NULL),
  
  -- Ocasiões Especiais - Email
  ('Email Ocasião Especial', 'Convite Especial', 'Prezado(a) {visitor_name},

Temos o prazer de convidá-lo(a) para nosso evento especial.
Data: {visit_date}
Hora: {visit_time}

Confirmamos sua presença!
{company_name}', 'email', 'ocasioes-especiais', true, true, NULL),
  
  -- Ocasiões Especiais - WhatsApp
  ('WhatsApp Ocasião Especial', NULL, '🎉 *Convite Especial* 🎉

Olá {visitor_name}!

Seria uma honra ter você em nosso evento:
📅 {visit_date}
🕐 {visit_time}

Aguardamos você!
_{company_name}_', 'whatsapp', 'ocasioes-especiais', true, true, NULL),

  -- Emergência - Email
  ('Email Emergência', 'ALERTA DE EMERGÊNCIA', 'ATENÇÃO {visitor_name},

Esta é uma mensagem de emergência.
Por favor siga as instruções da equipe de segurança imediatamente.

{company_name}', 'email', 'emergencia', true, true, NULL),
  
  -- Emergência - WhatsApp
  ('WhatsApp Emergência', NULL, '🚨 *ALERTA DE EMERGÊNCIA* 🚨

{visitor_name},

Por favor siga as instruções da equipe de segurança IMEDIATAMENTE.

_{company_name}_', 'whatsapp', 'emergencia', true, true, NULL),

  -- Agendamentos - Email (adicional)
  ('Email Confirmação Agendamento', 'Agendamento Confirmado', 'Olá {visitor_name},

Seu agendamento foi confirmado com sucesso!

📅 Data: {visit_date}
🕐 Hora: {visit_time}
👤 Responsável: {manager_name}
🏢 Departamento: {department_name}

Aguardamos você!
{company_name}', 'email', 'agendamentos', true, true, NULL),

  -- Agendamentos - WhatsApp (adicional)
  ('WhatsApp Confirmação Agendamento', NULL, '✅ *Agendamento Confirmado* ✅

Olá {visitor_name}!

📅 {visit_date}
🕐 {visit_time}
👤 {manager_name}
🏢 {department_name}

Até breve!
_{company_name}_', 'whatsapp', 'agendamentos', true, true, NULL)

ON CONFLICT DO NOTHING;
