-- Create coupons table
create table if not exists public.coupons (
  id uuid default gen_random_uuid() primary key,
  code text not null unique,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric not null,
  max_uses integer,
  used_count integer default 0,
  expires_at timestamptz,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.coupons enable row level security;

-- Policies for coupons (Super Admin only for management, Public/Auth for reading validation)
create policy "Super Admins can manage coupons"
  on public.coupons
  for all
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role = 'super_admin'
    )
  );

create policy "Authenticated users can read active coupons"
  on public.coupons
  for select
  to authenticated
  using (is_active = true);


-- Fix Check-in Templates (Remove Manager and Department info)
-- Check if the template exists, if so update it. If not, insert it without the sensitive fields.

-- Email Check-in
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
VALUES (
  'Email Check-in Visitante',
  'Bem-vindo à {company_name}',
  'Olá {visitor_name},

Seja bem-vindo à {company_name}!
Seu check-in foi realizado com sucesso.

Se precisar de ajuda, dirija-se à recepção.

Obrigado,
{company_name}',
  'email',
  'check-in',
  true,
  true,
  NULL
)
ON CONFLICT (name) DO UPDATE SET
  content = 'Olá {visitor_name},

Seja bem-vindo à {company_name}!
Seu check-in foi realizado com sucesso.

Se precisar de ajuda, dirija-se à recepção.

Obrigado,
{company_name}';

-- WhatsApp Check-in
INSERT INTO public.message_templates (name, subject, content, channel, category, is_default, is_active, company_id)
VALUES (
  'WhatsApp Check-in Visitante',
  NULL,
  '🎫 *Bem-vindo(a) à {company_name}!*

Olá *{visitor_name}*,

Seu check-in foi realizado com sucesso. ✅

Desejamos uma excelente visita!

_{company_name}_',
  'whatsapp',
  'check-in',
  true,
  true,
  NULL
)
ON CONFLICT (name) DO UPDATE SET
  content = '🎫 *Bem-vindo(a) à {company_name}!*

Olá *{visitor_name}*,

Seu check-in foi realizado com sucesso. ✅

Desejamos uma excelente visita!

_{company_name}_';
