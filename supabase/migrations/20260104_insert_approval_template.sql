-- Insert default approval request template
INSERT INTO public.message_templates (
    name,
    subject,
    content,
    channel,
    type,
    category,
    is_active,
    company_id
) VALUES (
    'Solicitação de Aprovação de Visita (WhatsApp)',
    'Aprovação de Visita',
    'Olá *{manager_name}*,\n\nO visitante *{visitor_name}* (Empresa: *{visitor_company}*) deseja entrar no departamento *{department_name}*.\n\nMotivo: {notes}\n\nPara aprovar ou rejeitar a entrada, clique no link abaixo:\n{approval_link}\n\nObrigado.',
    'whatsapp',
    'approval_request',
    'visitor',
    true,
    NULL -- Global template
);

INSERT INTO public.message_templates (
    name,
    subject,
    content,
    channel,
    type,
    category,
    is_active,
    company_id
) VALUES (
    'Solicitação de Aprovação de Visita (Email)',
    'Aprovação de Visita - {visitor_name}',
    '<p>Olá <strong>{manager_name}</strong>,</p><p>O visitante <strong>{visitor_name}</strong> (Empresa: {visitor_company}) deseja entrar no departamento <strong>{department_name}</strong>.</p><p><strong>Motivo:</strong> {notes}</p><p><a href="{approval_link}" style="display:inline-block;padding:10px 20px;background-color:#007bff;color:white;text-decoration:none;border-radius:5px;">Gerir Aprovação</a></p><p>Ou acesse este link: {approval_link}</p>',
    'email',
    'approval_request',
    'visitor',
    true,
    NULL -- Global template
);
