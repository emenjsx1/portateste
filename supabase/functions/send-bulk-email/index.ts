import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.7";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
};

interface EmailRequest {
  subject: string;
  content: string;
  audience: 'all' | 'specific_user';
  specific_email?: string;
}

const verifyUser = async (req: Request) => {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Authorization header');
  }

  const token = authHeader.replace('Bearer ', '');
  
  // Use the same pattern as send-user-invitation: getUser with SERVICE_ROLE_KEY client
  // This works because we're using the service role client to validate the user token
  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) {
    console.error("[Send Bulk Email] ❌ Token validation failed:", error?.message);
    throw new Error('Invalid token or user not found');
  }
  
  console.log("[Send Bulk Email] ✅ Token validated for user:", user.email || user.id);
  return user;
};

const wrapInTemplate = (content: string, subject: string) => {
  const logoUrl = "https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/system/easyhost-logo-purple.png"; // Usando URL pública do Supabase se possível ou logo local

  return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${subject}</title>
    <style>
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: #f4f7f9;
            margin: 0;
            padding: 0;
            -webkit-font-smoothing: antialiased;
        }
        .wrapper {
            width: 100%;
            table-layout: fixed;
            background-color: #f4f7f9;
            padding: 40px 0;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
        }
        .header {
            padding: 30px;
            text-align: center;
            background-color: #ffffff;
            border-bottom: 1px solid #f0f0f0;
        }
        .logo {
            max-height: 50px;
            width: auto;
        }
        .content {
            padding: 40px 30px;
            color: #334155;
            line-height: 1.6;
            font-size: 16px;
        }
        .footer {
            padding: 20px 30px;
            text-align: center;
            font-size: 13px;
            color: #94a3b8;
            background-color: #f8fafc;
        }
        .button {
            display: inline-block;
            padding: 12px 24px;
            background-color: #7c3aed;
            color: #ffffff !important;
            text-decoration: none;
            border-radius: 8px;
            font-weight: 600;
            margin-top: 20px;
        }
        h1, h2 { color: #1e293b; margin-top: 0; }
        p { margin-bottom: 16px; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="container">
            <div class="header">
                <img src="${logoUrl}" alt="PortaControl" class="logo">
            </div>
            <div class="content">
                ${content.replace(/\n/g, "<br>")}
            </div>
            <div class="footer">
                &copy; ${new Date().getFullYear()} PortaControl. Todos os direitos reservados.<br>
                Rua da Mesquita, Maputo, Moçambique.
            </div>
        </div>
    </div>
</body>
</html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("[Send Bulk Email] Request received at", new Date().toISOString());

    // Parse request body first
    let payload: EmailRequest;
    try {
      payload = await req.json();
      console.log("[Send Bulk Email] ✅ Payload parsed successfully");
    } catch (parseErr: any) {
      console.error("[Send Bulk Email] ❌ JSON parse error:", parseErr);
      return new Response(
        JSON.stringify({ error: "Invalid JSON body", details: parseErr?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { subject, content, audience, specific_email } = payload;

    console.log("[Send Bulk Email] Payload:", {
      hasSubject: !!subject,
      hasContent: !!content,
      audience,
      hasSpecificEmail: !!specific_email
    });

    // Validate required fields before auth
    if (!subject || !subject.trim()) {
      console.error("[Send Bulk Email] ❌ Missing subject");
      return new Response(
        JSON.stringify({ error: "Assunto é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!content || !content.trim()) {
      console.error("[Send Bulk Email] ❌ Missing content");
      return new Response(
        JSON.stringify({ error: "Conteúdo é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify user authentication manually (since verify_jwt = false)
    try {
      const user = await verifyUser(req);
      console.log("[Send Bulk Email] ✅ User authenticated:", user.email || user.id);
    } catch (authErr: any) {
      console.error("[Send Bulk Email] ❌ Auth error:", authErr);
      return new Response(
        JSON.stringify({ error: "Não autorizado", details: authErr?.message || "Token inválido ou ausente" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Fetch Recipients
    let recipients: string[] = [];

    try {
      if (audience === 'specific_user') {
        if (!specific_email || !specific_email.trim()) {
          console.error("[Send Bulk Email] ❌ Missing specific_email for specific_user audience");
          return new Response(
            JSON.stringify({ error: "Email do destinatário é obrigatório quando o público é 'Usuário específico'" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(specific_email.trim())) {
          console.error("[Send Bulk Email] ❌ Invalid email format:", specific_email);
          return new Response(
            JSON.stringify({ error: "Formato de email inválido" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        recipients = [specific_email.trim()];
        console.log(`[Send Bulk Email] ✅ Using specific email: ${specific_email}`);
      } else if (audience === 'all') {
        console.log("[Send Bulk Email] Fetching all company emails...");
        const { data: companies, error: companyError } = await supabase
          .from('companies')
          .select('email');

        if (companyError) {
          console.error("[Send Bulk Email] ❌ Company Fetch Error:", companyError);
          return new Response(
            JSON.stringify({ error: "Erro ao buscar destinatários", details: companyError.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        recipients = companies?.map(c => c.email).filter(e => e && e.includes('@')) || [];
        console.log(`[Send Bulk Email] ✅ Found ${recipients.length} company emails`);
      } else {
        console.error("[Send Bulk Email] ❌ Unknown audience:", audience);
        return new Response(
          JSON.stringify({ error: `Público desconhecido: ${audience}. Use 'all' ou 'specific_user'` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (recipients.length === 0) {
        console.warn("[Send Bulk Email] ⚠️ No recipients found");
        return new Response(
          JSON.stringify({ message: "Nenhum destinatário encontrado." }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } catch (recipientErr: any) {
      console.error("[Send Bulk Email] ❌ Error processing recipients:", recipientErr);
      return new Response(
        JSON.stringify({ error: "Erro ao processar destinatários", details: recipientErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Check for SMTP Config in Database
    const { data: settingsData, error: settingsError } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'smtp_config')
      .maybeSingle();

    if (settingsError) {
      console.error("[Send Bulk Email] Settings Fetch Error:", settingsError);
    } else if (settingsData?.value) {
      console.log("[Send Bulk Email] ✅ SMTP config found");
    } else {
      console.log("[Send Bulk Email] No SMTP config found, will use Resend API");
    }

    const smtpConfig = settingsData?.value;
    const useSmtp = smtpConfig && smtpConfig.host && smtpConfig.from_email;
    const results: Array<{ email: string; id?: string; error?: any; status: string; provider: string }> = [];
    const htmlEmail = wrapInTemplate(content, subject);

    // 3. Send Logic (SMTP vs Resend)
    if (useSmtp) {
      console.log(`Using SMTP: ${smtpConfig.host}:${smtpConfig.port} (From: ${smtpConfig.from_email})`);
      // Use SMTP
      const transporter = nodemailer.createTransport({
        host: smtpConfig.host,
        port: Number(smtpConfig.port) || 587,
        secure: Number(smtpConfig.port) === 465,
        auth: {
          user: smtpConfig.username,
          pass: smtpConfig.password
        },
        tls: {
          rejectUnauthorized: false
        }
      });

      for (const email of recipients) {
        try {
          console.log(`Attempting SMTP send to ${email}...`);
          const info = await transporter.sendMail({
            from: `"${smtpConfig.from_name || 'System'}" <${smtpConfig.from_email}>`,
            to: email,
            subject: subject,
            html: htmlEmail,
          });
          console.log(`SMTP Success for ${email}: ${info.messageId}`);
          results.push({ email, id: info.messageId, status: 'sent', provider: 'smtp' });
        } catch (err: any) {
          console.error(`SMTP Detailed Error for ${email}:`, {
            message: err.message,
            code: err.code,
            command: err.command,
            response: err.response
          });
          results.push({ email, error: err.message, status: 'failed', provider: 'smtp' });
        }
      }

    } else {
      console.log("Using Resend API Fallback");
      // Fallback to Resend (Original Logic)
      if (!RESEND_API_KEY) {
        throw new Error("Nenhum método de envio configurado (SMTP ou Resend).");
      }

      for (const email of recipients) {
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: "onboarding@resend.dev",
              to: [email],
              subject: subject,
              html: htmlEmail,
            }),
          });

          const data = await res.json();

          if (!res.ok) {
            console.error(`Resend Error for ${email}:`, data);
            results.push({ email, error: data, status: res.status.toString(), provider: 'resend' });
          } else {
            results.push({ email, id: data.id, status: 'sent', provider: 'resend' });
          }
        } catch (err: any) {
          console.error(`Resend Fetch Error for ${email}:`, err);
          results.push({ email, error: err.message, status: 'failed', provider: 'resend' });
        }
      }
    }

    return new Response(JSON.stringify({ success: true, count: recipients.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: any) {
    console.error("[Send Bulk Email] ❌ Unhandled error:", error);
    console.error("[Send Bulk Email] Error stack:", error.stack);
    console.error("[Send Bulk Email] Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
    
    const errorMessage = error?.message || error?.toString() || "Erro desconhecido ao enviar emails";
    const isAuthError = errorMessage.includes('Missing Authorization') || 
                       errorMessage.includes('Invalid token') || 
                       errorMessage.includes('Unauthorized') ||
                       errorMessage.includes('Não autorizado');
    
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        details: error?.stack ? error.stack.substring(0, 500) : undefined
      }),
      {
        status: isAuthError ? 401 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

