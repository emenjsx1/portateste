import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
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
        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        )

        const { token, full_name, password } = await req.json()
        console.log('Received acceptance request for token:', token ? token.substring(0, 5) + '...' : 'null')

        // Validate input
        if (!token || !full_name || !password) {
            throw new Error('Token, full_name, and password are required')
        }

        if (password.length < 6) {
            throw new Error('Password must be at least 6 characters')
        }

        // Get invitation using secure RPC
        const { data: invitationData, error: inviteError } = await supabase
            .rpc('get_invitation_by_token', {
                token_input: token
            })

        if (inviteError) {
            console.error('RPC Error:', inviteError)
            throw new Error(`Invalid invitation: ${inviteError.message}`)
        }

        const invitation = Array.isArray(invitationData) ? invitationData[0] : invitationData

        if (!invitation) {
            throw new Error('Invitation not found, expired, or already used')
        }

        // Check if email already exists
        const { data: existingUsers } = await supabase.auth.admin.listUsers()
        const emailExists = existingUsers?.users.some(u => u.email === invitation.email)

        if (emailExists) {
            throw new Error('An account with this email already exists')
        }

        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: invitation.email,
            password: password,
            email_confirm: true, // Auto-confirm email for invited users
            user_metadata: {
                full_name: full_name
            }
        })

        if (authError || !authData.user) {
            throw new Error(`Failed to create user: ${authError?.message}`)
        }

        // Create profile
        const { error: profileError } = await supabase
            .from('profiles')
            .insert({
                id: authData.user.id,
                full_name: full_name,
                phone: invitation.phone,
                company_id: invitation.company_id
            })

        if (profileError) {
            // Rollback: delete auth user
            await supabase.auth.admin.deleteUser(authData.user.id)
            throw new Error(`Failed to create profile: ${profileError.message}`)
        }

        // Assign role
        const { error: roleError } = await supabase
            .from('user_roles')
            .insert({
                user_id: authData.user.id,
                role: invitation.role
            })

        if (roleError) {
            // Rollback: delete profile and auth user
            await supabase.from('profiles').delete().eq('id', authData.user.id)
            await supabase.auth.admin.deleteUser(authData.user.id)
            throw new Error(`Failed to assign role: ${roleError.message}`)
        }

        // Mark invitation as accepted
        await supabase
            .from('user_invitations')
            .update({
                status: 'accepted',
                accepted_at: new Date().toISOString()
            })
            .eq('id', invitation.id)

        // Send welcome email
        const { data: company } = await supabase
            .from('companies')
            .select('name')
            .eq('id', invitation.company_id)
            .single()

        const roleNames = {
            admin: 'Administrador',
            manager: 'Gestor',
            user: 'Utilizador'
        }

        const welcomeHtml = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f7f9; }
    .container { max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05); }
    .header { background-color: #D32F2F; color: white; padding: 40px 20px; text-align: center; }
    .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
    .content { padding: 40px 30px; }
    .content h2 { color: #1e293b; font-size: 22px; margin-top: 0; }
    .benefits { margin: 30px 0; padding: 0; list-style: none; }
    .benefit-item { display: flex; align-items: flex-start; margin-bottom: 20px; }
    .benefit-icon { color: #D32F2F; margin-right: 15px; font-size: 20px; font-weight: bold; }
    .benefit-content h4 { margin: 0; color: #334155; font-size: 16px; }
    .benefit-content p { margin: 5px 0 0; color: #64748b; font-size: 14px; }
    .cta-container { text-align: center; margin: 40px 0; }
    .button { display: inline-block; background-color: #D32F2F; color: white !important; padding: 16px 32px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; transition: background 0.3s; }
    .footer { background-color: #f8fafc; padding: 20px; text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #e2e8f0; }
    .company-info { margin-top: 15px; font-weight: 600; color: #475569; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>PortaControl</h1>
      <p>Gestão Inteligente de Acessos e Visitantes</p>
    </div>
    <div class="content">
      <h2>Olá ${full_name}! 👋</h2>
      <p>Estamos entusiasmados por ter você e a <strong>${company?.name || 'sua empresa'}</strong> connosco. O PortaControl foi desenhado para simplificar e modernizar o controle de acessos da sua organização.</p>
      
      <h3>Porquê escolher o PortaControl?</h3>
      <div class="benefits">
        <div class="benefit-item">
          <div class="benefit-icon">✓</div>
          <div class="benefit-content">
            <h4>Segurança em Tempo Real</h4>
            <p>Monitore quem entra e sai das suas instalações com notificações instantâneas.</p>
          </div>
        </div>
        <div class="benefit-item">
          <div class="benefit-icon">✓</div>
          <div class="benefit-content">
            <h4>Eficiência Operacional</h4>
            <p>Check-in rápido via QR Code e eliminação de registos manuais em papel.</p>
          </div>
        </div>
        <div class="benefit-item">
          <div class="benefit-icon">✓</div>
          <div class="benefit-content">
            <h4>Relatórios Inteligentes</h4>
            <p>Analise dados de fluxo de visitantes para tomar melhores decisões de gestão.</p>
          </div>
        </div>
      </div>

      <div class="cta-container">
        <p>Para desbloquear todas as funcionalidades e começar a operar em pleno:</p>
        <a href="${Deno.env.get('APP_URL') || 'https://portacontrol.com'}/checkout" class="button">Subscrever um Plano</a>
      </div>

      <p>Se tiver qualquer dúvida, a nossa equipa de suporte está sempre disponível para ajudar.</p>
      
      <p>Bem-vindo ao futuro do controle de acessos!</p>
      <div class="company-info">Equipa PortaControl</div>
    </div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} PortaControl. Todos os direitos reservados.<br>
      Uma solução <a href="http://www.easyhost.co.mz" style="color: #94a3b8; text-decoration: underline;">Easyhost Moçambique, SA</a>
    </div>
  </div>
</body>
</html>
    `

        await supabase.functions.invoke('send-email', {
            headers: {
                Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
            },
            body: {
                to: invitation.email,
                subject: 'Bem-vindo ao PortaControl!',
                html: welcomeHtml,
                skip_template: true
            }
        })

        return new Response(
            JSON.stringify({
                success: true,
                user_id: authData.user.id,
                email: invitation.email
            }),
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
