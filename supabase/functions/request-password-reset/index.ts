import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ResetRequest {
  email: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate request body
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { email }: ResetRequest = body;

    if (!email || typeof email !== 'string' || !email.trim()) {
      return new Response(
        JSON.stringify({ error: "Email é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return new Response(
        JSON.stringify({ error: "Formato de email inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      console.error("Missing Supabase environment variables");
      return new Response(
        JSON.stringify({ error: "Configuração do servidor incompleta" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

    // 1. Check if user exists first (optional - to avoid revealing if email exists)
    // We'll still generate the link even if user doesn't exist for security reasons
    const normalizedEmail = email.trim().toLowerCase();

    // 2. Generate password reset link
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: normalizedEmail,
      options: {
        redirectTo: `${Deno.env.get("APP_URL") || req.headers.get("origin") || 'https://portacontrol.com'}/auth/reset-password`
      }
    });

    if (linkError) {
      console.error("Error generating password reset link:", linkError);
      // Don't reveal if email exists or not for security
      // Still return success to prevent email enumeration
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Se o email existir, você receberá um link de recuperação." 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseActionUrl = linkData?.properties?.action_link;
    if (!supabaseActionUrl) {
      console.error("Failed to generate action link - no action_link in response");
      // Still return success to prevent email enumeration
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Se o email existir, você receberá um link de recuperação." 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Wrap the link in our confirmation page to prevent pre-fetching
    const appBaseUrl = Deno.env.get("APP_URL") || req.headers.get("origin") || 'https://portacontrol.com';
    const actionUrl = `${appBaseUrl}/auth/confirm-recovery?link=${encodeURIComponent(supabaseActionUrl)}`;
    
    console.log(`[Password Reset] Generated link for ${normalizedEmail}`);

    // 2. Prepare HTML email template
    const htmlEmail = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Recuperação de Senha</title>
        <style>
          body { font-family: 'Montserrat', sans-serif; background-color: #f4f4f7; color: #51545E; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
          .header { background-color: #DC2626; padding: 24px; text-align: center; }
          .header img { height: 40px; }
          .content { padding: 32px; }
          .button { display: inline-block; background-color: #DC2626; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold; margin-top: 16px; }
          .footer { padding: 24px; text-align: center; font-size: 12px; color: #6b6e76; background-color: #f4f4f7; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2 style="color: white; margin: 0;">PortaControl</h2>
          </div>
          <div class="content">
            <h1>Recuperação de Senha</h1>
            <p>Olá,</p>
            <p>Recebemos um pedido para redefinir a sua senha no PortaControl. Se não fez este pedido, pode ignorar este email.</p>
            <p>Para definir uma nova senha, clique no botão abaixo:</p>
            <div style="text-align: center; margin: 32px 0;">
              <a href="${actionUrl}" class="button">Redefinir Minha Senha</a>
            </div>
            <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #eaeaec;">
              <p style="font-size: 12px; color: #6b6e76; margin-bottom: 8px;">Se o botão não funcionar, clique no link abaixo ou copie-o para o seu navegador:</p>
              <p style="word-break: break-all; font-size: 11px; margin: 0;">
                <a href="${actionUrl}" style="color: #DC2626; text-decoration: none;">Recuperar Senha &rarr;</a>
              </p>
            </div>
            <p style="margin-top: 24px; font-size: 11px; color: #999;">Este link expira em 1 hora por razões de segurança.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} PortaControl. Todos os direitos reservados.</p>
            <p>Av. de Moçambique Nº 1843, Maputo, Moçambique</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // 3. Use the send-email Edge Function with system SMTP settings
    // IMPORTANT: Não passar company_id para forçar uso do SMTP global
    const sendEmailUrl = `${supabaseUrl}/functions/v1/send-email`;

    console.log(`[Password Reset] 🔵 Starting email send process for ${normalizedEmail}`);
    console.log(`[Password Reset] 🔵 Send-email URL: ${sendEmailUrl}`);
    console.log(`[Password Reset] 🔵 No company_id - will use GLOBAL SMTP`);

    try {
      const emailPayload = {
        to: normalizedEmail,
        subject: "Redefinição de Senha - PortaControl",
        html: htmlEmail,
        // Explicitamente NÃO passar company_id para usar SMTP global
      };

      console.log(`[Password Reset] 🔵 Calling send-email with payload:`, JSON.stringify({ ...emailPayload, html: '[HTML_CONTENT]' }));

      const emailResponse = await fetch(sendEmailUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify(emailPayload),
      });

      console.log(`[Password Reset] 🔵 Send-email response status: ${emailResponse.status} ${emailResponse.statusText}`);

      if (!emailResponse.ok) {
        const errorText = await emailResponse.text();
        console.error(`[Password Reset] ❌ Send email FAILED (${emailResponse.status}):`, errorText);
        // Log error but still return success to prevent email enumeration
        // The email might still be sent if it's a temporary SMTP issue
        console.warn(`[Password Reset] ⚠️ Email send failed for ${normalizedEmail}, but returning success for security`);
      } else {
        const emailData = await emailResponse.json();
        console.log(`[Password Reset] ✅ Email sent successfully to ${normalizedEmail}`);
        console.log(`[Password Reset] ✅ Email response:`, JSON.stringify(emailData, null, 2));
      }
    } catch (emailError: any) {
      console.error(`[Password Reset] ❌ EXCEPTION calling send-email function:`, emailError);
      console.error(`[Password Reset] ❌ Error message:`, emailError.message);
      console.error(`[Password Reset] ❌ Error stack:`, emailError.stack);
      // Still return success to prevent email enumeration
    }

    // Always return success to prevent email enumeration attacks
    // Even if email sending fails, we don't reveal this to the user
    return new Response(JSON.stringify({
      success: true,
      message: "Se o email existir na nossa base de dados, você receberá um link de recuperação de senha."
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error: any) {
    console.error("[Password Reset] Unexpected error:", error);
    // Return generic error to prevent information leakage
    return new Response(JSON.stringify({ 
      error: "Ocorreu um erro ao processar a solicitação. Por favor, tente novamente mais tarde." 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
