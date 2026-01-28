import { serve } from 'https://deno.land/std@0.190.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error('Missing required env vars', {
        hasUrl: !!SUPABASE_URL,
        hasServiceRole: !!SUPABASE_SERVICE_ROLE_KEY,
      })
      return new Response(
        JSON.stringify({ error: 'Configuração do servidor incompleta (SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY).' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { email, phone, role, company_id } = await req.json()

    // Validate input
    if (!email || !role || !company_id) {
      throw new Error('Email, role, and company_id are required')
    }

    if (!['user', 'manager', 'admin'].includes(role)) {
      throw new Error('Invalid role')
    }

    // Get auth user
    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Não autenticado. Faça login novamente e tente de novo.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    const match = authHeader.match(/Bearer\s+(.+)/i)
    const token = match?.[1]?.trim()
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Token inválido. Faça login novamente e tente de novo.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)

    if (userError || !user) {
      console.error('Auth getUser failed', { userError })
      return new Response(
        JSON.stringify({ error: 'Não autorizado. Faça login novamente e tente de novo.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    // Check if user is admin/manager of the company
    const { data: userRoles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)

    const roles = userRoles?.map(r => r.role) || []
    const hasPermission = roles.includes('admin') || roles.includes('manager')

    if (!hasPermission) {
      return new Response(
        JSON.stringify({ error: 'Apenas Administradores e Gestores podem enviar convites.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      )
    }

    // Check if email already has an account
    const { data: existingUsers, error: listUsersError } = await supabase.auth.admin.listUsers()
    if (listUsersError) {
      console.error('Failed to list users:', listUsersError)
      throw new Error(`Falha ao verificar utilizadores existentes: ${listUsersError.message}`)
    }
    const emailExists = existingUsers?.users.some(u => u.email === email)

    if (emailExists) {
      return new Response(
        JSON.stringify({ error: 'Já existe um utilizador com este email.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 }
      )
    }

    // Check for existing pending invitation
    const { data: existingInvite } = await supabase
      .from('user_invitations')
      .select('id')
      .eq('email', email)
      .eq('company_id', company_id)
      .eq('status', 'pending')
      .maybeSingle()

    if (existingInvite) {
      return new Response(
        JSON.stringify({ error: 'Já existe um convite pendente para este email.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 }
      )
    }

    // Get company details
    const { data: company } = await supabase
      .from('companies')
      .select('name, slug')
      .eq('id', company_id)
      .single()

    if (!company) {
      return new Response(
        JSON.stringify({ error: 'Empresa não encontrada.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      )
    }

    // Create invitation
    const { data: invitation, error: inviteError } = await supabase
      .from('user_invitations')
      .insert({
        email,
        phone,
        role,
        company_id,
        invited_by: user.id
      })
      .select()
      .single()

    if (inviteError) throw inviteError

    // Send invitation email
    const inviteLink = `${Deno.env.get('APP_URL') || 'https://portacontrol.com'}/accept-invite/${invitation.token}`

    const roleNames = {
      admin: 'Administrador',
      manager: 'Gestor',
      user: 'Utilizador'
    }

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #D32F2F; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background-color: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; background-color: #D32F2F; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: bold; }
    .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎉 Convite para PortaControl</h1>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Você foi convidado para se juntar à <strong>${company.name}</strong> no PortaControl como <strong>${roleNames[role as keyof typeof roleNames]}</strong>!</p>
      
      <p><strong>Suas permissões incluem:</strong></p>
      <ul>
        ${role === 'admin' ? `
          <li>✅ Ver todos os módulos</li>
          <li>✅ Criar, editar e eliminar dados</li>
          <li>✅ Gerir configurações</li>
          <li>✅ Gerir utilizadores</li>
        ` : role === 'manager' ? `
          <li>✅ Ver todos os módulos</li>
          <li>✅ Criar, editar e eliminar dados</li>
          <li>✅ Gerir configurações</li>
          <li>✅ Gerir utilizadores</li>
        ` : `
          <li>✅ Ver todos os módulos</li>
          <li>✅ Criar e editar dados</li>
          <li>❌ Eliminar dados</li>
          <li>❌ Acesso às configurações</li>
        `}
      </ul>
      
      <p>Clique no botão abaixo para aceitar o convite e criar sua conta:</p>
      <div style="text-align: center;">
        <a href="${inviteLink}" class="button">Aceitar Convite</a>
      </div>
      
      <p style="font-size: 12px; color: #666; margin-top: 20px;">
        Este convite expira em 7 dias. Se você não solicitou este convite, pode ignorar este email.
      </p>
      
      <p style="font-size: 12px; color: #666;">
        Link alternativo: <a href="${inviteLink}">${inviteLink}</a>
      </p>
    </div>
    <div class="footer">
      <p><strong>PortaControl</strong> - Sistema de Gestão de Visitantes</p>
      <p>EASYHOST MOÇAMBIQUE, SA</p>
    </div>
  </div>
</body>
</html>
    `

    // Send email via send-email function
    const { data: emailData, error: emailError } = await supabase.functions.invoke('send-email', {
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY
      },
      body: {
        to: email,
        subject: `Convite para ${company.name} - PortaControl`,
        html: emailHtml,
        company_id: company_id,
        skip_template: true
      }
    })

    if (emailError) {
      console.error("Failed to send invitation email (invoke error):", emailError)
    } else if (emailData?.error) {
      console.error("Failed to send invitation email (function error):", emailData.error)
    } else {
      console.log("Invitation email sent successfully")
    }

    return new Response(
      JSON.stringify({ success: true, invitation_id: invitation.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
