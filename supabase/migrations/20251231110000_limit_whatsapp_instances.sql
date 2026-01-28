
-- Enforce a limit of one WhatsApp instance per company
alter table public.whatsapp_instances add constraint unique_company_instance unique (company_id);
