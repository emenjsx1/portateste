import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Resend } from "npm:resend@2.0.0";
import nodemailer from "npm:nodemailer@6.9.7";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailRequest {
  to: string;
  subject: string;
  html: string;
  from_email?: string;
  from_name?: string;
  company_id?: string;
  attachments?: Array<{
    filename: string;
    content: string;
    contentType?: string;
  }>;
}

const wrapInTemplate = (html: string, title?: string, companyName?: string, logoUrl?: string) => {
  return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; margin: 0; padding: 0; background-color: #fce4ec; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #fce4ec; padding: 40px 0; }
        .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); }
        .header { background-color: #D32F2F; padding: 30px; text-align: center; border-bottom: 4px solid #b71c1c; }
        .logo { max-height: 60px; background-color: rgba(255, 255, 255, 0.9); padding: 8px; border-radius: 4px; }
        .content { padding: 40px 30px; color: #333333; line-height: 1.6; }
        .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; }
        h1, h2, h3 { color: #880e4f; margin-top: 0; }
        p { margin-bottom: 16px; }
        a { color: #D32F2F; text-decoration: none; font-weight: bold; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="container">
            <div class="header">
                ${logoUrl ? `<img src="${logoUrl}" alt="${companyName}" class="logo">` : ''}
                <div style="color: white; margin-top: 10px; font-weight: bold; font-size: 20px; letter-spacing: 1px;">${companyName?.toUpperCase() || 'PORTACONTROL'}</div>
            </div>
            <div class="content">
                ${html}
            </div>
            <div class="footer">
                &copy; ${new Date().getFullYear()} ${companyName || 'PortaControl'}. Desenvolvido por <a href="http://www.easyhost.co.mz" target="_blank" style="color: #D32F2F;">EasyHost Moçambique</a>
            </div>
        </div>
    </div>
</body>
</html>`;
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let payload: EmailRequest;
    try {
      payload = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { to, subject, html, from_email, from_name, company_id, attachments } = payload;

    // Validate required fields
    if (!to || !subject || !html) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: to, subject, and html are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return new Response(
        JSON.stringify({ error: "Invalid email address format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[Email] Request for ${to}. company_id: ${company_id || 'NONE'} (will use ${company_id ? 'company' : 'GLOBAL'} SMTP)`);

    // FETCH COMPANY DETAILS FOR WHITE LABEL
    let companyName = from_name;
    let companyLogo = null;
    let customSmtp = null;

    if (company_id) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        const { data: companyData } = await supabase
          .from('companies')
          .select('name, logo_url')
          .eq('id', company_id)
          .maybeSingle();

        if (companyData) {
          companyName = companyName || companyData.name;
          companyLogo = companyData.logo_url;
        }

        const { data: smtp } = await supabase
          .from('smtp_settings')
          .select('*')
          .eq('company_id', company_id)
          .maybeSingle();

        customSmtp = smtp;

      } catch (err) {
        console.error(`[Email] Error fetching company/SMTP for ${company_id}:`, err);
      }
    }

    // Check if HTML is already a complete document or just partial HTML
    // If it's partial HTML (like <div>...</div>), wrap it in template
    // If it's a complete HTML document, use it as-is
    const trimmedHtml = html.trim();
    const isCompleteHtml = trimmedHtml.toLowerCase().startsWith('<!doctype') || 
                          trimmedHtml.toLowerCase().startsWith('<html');
    
    // If it's partial HTML (contains HTML tags but not a complete document), wrap it
    const hasHtmlTags = /<[a-z][\s\S]*>/i.test(trimmedHtml);
    const htmlEmail = isCompleteHtml 
      ? html 
      : wrapInTemplate(html, subject, companyName, companyLogo);

    let transporter = null;
    let fromAddress = from_email || "PortaControl <info@portacontrol.com>";
    let replyTo = null;

    // If we have a custom name but no custom email, try to craft it
    if (companyName && !from_email) {
      // Create reply-to email from company name: nome@portacontrol.com
      const replyToName = companyName.toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // Remove accents
        .replace(/[^a-z0-9]/g, '-') // Replace non-alphanumeric with dash
        .replace(/-+/g, '-') // Replace multiple dashes with single
        .replace(/^-|-$/g, ''); // Remove leading/trailing dashes
      replyTo = `${replyToName}@portacontrol.com`;
      fromAddress = `"${companyName}" <info@portacontrol.com>`;
    }

    // 1. Try Custom SMTP if company_id provided
    let customSmtpFailed = false;
    if (customSmtp && customSmtp.host && customSmtp.username && customSmtp.password) {
      console.log(`[Email] Found Company SMTP for ${company_id}: ${customSmtp.host}`);
      transporter = nodemailer.createTransport({
        host: customSmtp.host,
        port: customSmtp.port,
        secure: customSmtp.port === 465 || customSmtp.port === "465",
        auth: {
          user: customSmtp.username,
          pass: customSmtp.password,
        },
        tls: { rejectUnauthorized: false }
      });

      if (customSmtp.from_email) {
        fromAddress = customSmtp.from_name
          ? `"${customSmtp.from_name}" <${customSmtp.from_email}>`
          : (companyName ? `"${companyName}" <${customSmtp.from_email}>` : customSmtp.from_email);
        // When using custom SMTP, no reply-to needed (uses their own SMTP)
        replyTo = null;
      } else if (customSmtp.from_name) {
        // Custom SMTP but no from_email - use global with reply-to
        const replyToName = customSmtp.from_name.toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
        replyTo = `${replyToName}@portacontrol.com`;
      }
    } else if (customSmtp) {
      console.log(`[Email] Company SMTP found but incomplete configuration, using Global SMTP`);
      customSmtpFailed = true;
    }

    // 2. If no Company SMTP configured or Company SMTP failed, try Global SMTP
    // IMPORTANT: Always try Global SMTP if no company_id or if company SMTP failed
    // NOTE: If global SMTP is Resend, prefer using Resend API directly for better reliability
    if (!transporter) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        console.log("[Email] Fetching Global SMTP settings from system_settings...");
        const { data: globalSettings, error: settingsError } = await supabase
          .from('system_settings')
          .select('value')
          .eq('key', 'smtp_config')
          .maybeSingle();

        if (settingsError) {
          console.error("[Email] Error fetching global SMTP settings:", settingsError);
        }

        if (globalSettings?.value) {
          let activeSmtp = globalSettings.value;
          if (typeof activeSmtp === 'string') {
            try {
              activeSmtp = JSON.parse(activeSmtp);
            } catch (e) {
              console.error("[Email] Failed to parse global SMTP settings JSON:", e);
              activeSmtp = null;
            }
          }

          // If global SMTP is Resend (smtp.resend.com), prefer using Resend API directly
          // Resend SMTP can be unreliable, so we'll skip SMTP and use API directly
          if (activeSmtp && activeSmtp.host && activeSmtp.host.includes('resend.com')) {
            console.log("[Email] Global SMTP is Resend - will use Resend API directly instead of SMTP for better reliability");
            // Don't create transporter, will fall through to Resend API
            if (activeSmtp.from_email) {
              fromAddress = activeSmtp.from_name
                ? `"${activeSmtp.from_name}" <${activeSmtp.from_email}>`
                : activeSmtp.from_email;
            } else {
              fromAddress = "PortaControl <info@portacontrol.com>";
            }
          } else if (activeSmtp && activeSmtp.host && activeSmtp.username && activeSmtp.password) {
            console.log(`[Email] Using Global SMTP Settings: ${activeSmtp.host}:${activeSmtp.port} (from: ${activeSmtp.from_email || 'N/A'})`);
            transporter = nodemailer.createTransport({
              host: activeSmtp.host,
              port: Number(activeSmtp.port) || 587,
              secure: Number(activeSmtp.port) === 465 || activeSmtp.port === "465",
              auth: {
                user: activeSmtp.username,
                pass: activeSmtp.password,
              },
              tls: { rejectUnauthorized: false }
            });

            if (activeSmtp.from_email) {
              fromAddress = activeSmtp.from_name
                ? `"${activeSmtp.from_name}" <${activeSmtp.from_email}>`
                : activeSmtp.from_email;
            } else {
              fromAddress = "PortaControl <info@portacontrol.com>";
            }
            
            // When using global SMTP, set reply-to from company name if available
            if (companyName && !replyTo) {
              const replyToName = companyName.toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]/g, '-')
                .replace(/-+/g, '-')
                .replace(/^-|-$/g, '');
              replyTo = `${replyToName}@portacontrol.com`;
            }
          } else {
            console.warn("[Email] Global SMTP settings found but incomplete (missing host, username, or password)");
          }
        } else {
          console.warn("[Email] No Global SMTP settings found in system_settings table");
        }
      } catch (err) {
        console.error("[Email] Error fetching/config Global SMTP:", err);
      }
    }

    // 3. Send using Transporter (SMTP)
    if (transporter) {
      try {
        const mailOptions: any = {
          from: fromAddress,
          to,
          subject,
          html: htmlEmail
        };

        // Add reply-to if configured
        if (replyTo) {
          mailOptions.replyTo = replyTo;
        }

        if (attachments && attachments.length > 0) {
          mailOptions.attachments = attachments.map(att => ({
            filename: att.filename,
            content: att.content,
            encoding: 'base64',
            contentType: att.contentType || 'application/pdf'
          }));
        }

        await transporter.sendMail(mailOptions);
        const provider = company_id ? 'company_smtp' : 'global_smtp';
        console.log(`[Email] ✅ Successfully sent via ${provider} (${fromAddress} -> ${to})`);
        return new Response(JSON.stringify({ success: true, provider, from: fromAddress }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      } catch (smtpError: any) {
        console.error("[Email] SMTP Send Error:", smtpError);
        // If custom SMTP failed, try global SMTP as fallback
        if (customSmtp && !customSmtpFailed) {
          console.log("[Email] Custom SMTP failed, trying Global SMTP as fallback");
          customSmtpFailed = true;
          transporter = null;
          // Retry with global SMTP (will be handled in the next section)
        } else {
          console.log("[Email] SMTP failed, falling back to default provider");
        }
      }
    }

    // 3b. Retry with Global SMTP if custom SMTP failed during send
    if (customSmtpFailed && !transporter) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        const { data: globalSettings } = await supabase
          .from('system_settings')
          .select('value')
          .eq('key', 'smtp_config')
          .maybeSingle();

        if (globalSettings?.value) {
          let activeSmtp = globalSettings.value;
          if (typeof activeSmtp === 'string') {
            try {
              activeSmtp = JSON.parse(activeSmtp);
            } catch (e) {
              console.error("[Email] Failed to parse global SMTP settings JSON:", e);
              activeSmtp = null;
            }
          }

          if (activeSmtp) {
            console.log("[Email] Using Global SMTP Settings as fallback");
            transporter = nodemailer.createTransport({
              host: activeSmtp.host,
              port: activeSmtp.port,
              secure: activeSmtp.port === 465 || activeSmtp.port === "465",
              auth: {
                user: activeSmtp.username,
                pass: activeSmtp.password,
              },
              tls: { rejectUnauthorized: false }
            });

            if (activeSmtp.from_email) {
              fromAddress = activeSmtp.from_name
                ? `"${activeSmtp.from_name}" <${activeSmtp.from_email}>`
                : activeSmtp.from_email;
            }
            
            // When using global SMTP fallback, set reply-to from company name
            if (companyName && !replyTo) {
              const replyToName = companyName.toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]/g, '-')
                .replace(/-+/g, '-')
                .replace(/^-|-$/g, '');
              replyTo = `${replyToName}@portacontrol.com`;
            }

            // Try sending again with global SMTP
            try {
              const mailOptions: any = {
                from: fromAddress,
                to,
                subject,
                html: htmlEmail
              };

              // Add reply-to if configured
              if (replyTo) {
                mailOptions.replyTo = replyTo;
              }

              // Add reply-to if configured
              if (replyTo) {
                mailOptions.replyTo = replyTo;
              }

              if (attachments && attachments.length > 0) {
                mailOptions.attachments = attachments.map(att => ({
                  filename: att.filename,
                  content: att.content,
                  encoding: 'base64',
                  contentType: att.contentType || 'application/pdf'
                }));
              }

              await transporter.sendMail(mailOptions);
              console.log(`[Email] Successfully sent via Global SMTP fallback (${fromAddress} -> ${to})`);
              return new Response(JSON.stringify({ success: true, provider: 'global_smtp_fallback', from: fromAddress }), {
                status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
              });
            } catch (globalSmtpError: any) {
              console.error("[Email] Global SMTP fallback also failed:", globalSmtpError);
            }
          }
        }
      } catch (err) {
        console.error("[Email] Error fetching/config Global SMTP fallback:", err);
      }
    }

    // 4. Fallback to Resend (API)
    // Use Resend API if no transporter was created (e.g., when global SMTP is Resend or SMTP failed)
    console.log("[Email] Using Resend API (SMTP not available or Resend detected)");
    
    // Try to get Resend API key from environment or from global SMTP password (if it's a Resend API key)
    let RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    
    // If no RESEND_API_KEY in env, try to get it from global SMTP config (Resend stores API key as password)
    if (!RESEND_API_KEY) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        const { data: globalSettings } = await supabase
          .from('system_settings')
          .select('value')
          .eq('key', 'smtp_config')
          .maybeSingle();

        if (globalSettings?.value) {
          let activeSmtp = globalSettings.value;
          if (typeof activeSmtp === 'string') {
            try {
              activeSmtp = JSON.parse(activeSmtp);
            } catch (e) {
              activeSmtp = null;
            }
          }

          // If it's Resend SMTP, use the password as API key
          if (activeSmtp && activeSmtp.host && activeSmtp.host.includes('resend.com') && activeSmtp.password) {
            RESEND_API_KEY = activeSmtp.password;
            console.log("[Email] Using Resend API key from global SMTP config");
          }
        }
      } catch (err) {
        console.error("[Email] Error fetching Resend API key from config:", err);
      }
    }

    if (RESEND_API_KEY) {
      try {
        console.log("[Email] Attempting to send via Resend API...");
        const resend = new Resend(RESEND_API_KEY);
        
        // Use from_address if available, otherwise use default
        let resendFrom = from_email && from_name 
          ? `${from_name} <${from_email}>` 
          : (fromAddress || "PortaControl <info@portacontrol.com>");

        console.log(`[Email] Resend from: ${resendFrom}`);

        const emailOptions: any = {
          from: resendFrom,
          to: [to],
          subject: subject,
          html: htmlEmail,
        };

        // Add reply-to if configured
        if (replyTo) {
          emailOptions.reply_to = replyTo;
        }

        if (attachments && attachments.length > 0) {
          emailOptions.attachments = attachments.map(att => ({
            filename: att.filename,
            content: Buffer.from(att.content, 'base64'),
          }));
        }

        const emailResponse = await resend.emails.send(emailOptions);
        
        if (emailResponse.error) {
          console.error("[Email] Resend API error:", emailResponse.error);
          throw new Error(emailResponse.error.message);
        }

        console.log(`[Email] ✅ Successfully sent via Resend API (${resendFrom} -> ${to})`);
        return new Response(JSON.stringify({ 
          success: true, 
          data: emailResponse, 
          provider: 'resend_api',
          from: resendFrom
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (resendErr: any) {
        console.error("[Email] ❌ Resend API attempt failed:", resendErr);
        console.error("[Email] ❌ Resend error details:", JSON.stringify(resendErr, null, 2));
      }
    } else {
      console.error("[Email] ❌ No RESEND_API_KEY found in environment or SMTP config.");
    }

    // 5. If all failed
    return new Response(
      JSON.stringify({ error: "Failed to send email. Check SMTP settings or Resend API key." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("[Email] Fatal error:", error);
    return new Response(
      JSON.stringify({ error: error.message, stack: error.stack }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
