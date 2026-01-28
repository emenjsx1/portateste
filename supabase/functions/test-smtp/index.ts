import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

// Polyfill Buffer for Deno (nodemailer requires it)
import { Buffer } from "https://deno.land/x/node_buffer@1.1.0/mod.ts";
// Make Buffer available globally for nodemailer BEFORE importing nodemailer
(globalThis as any).Buffer = Buffer;
if (typeof (globalThis as any).global === 'undefined') {
  (globalThis as any).global = globalThis;
}

// Polyfill dns.lookup for Deno (nodemailer requires it via unenv)
// unenv doesn't implement dns.lookup, so we need to provide it before nodemailer loads
// This must be set up BEFORE importing nodemailer

// Set up dns module polyfill
if (typeof (globalThis as any).dns === 'undefined') {
  (globalThis as any).dns = {};
}

// Polyfill dns.lookup - must work with both callback and promise patterns
// nodemailer/unenv may call it in different ways
(globalThis as any).dns.lookup = function(hostname: string, optionsOrCallback?: any, callback?: Function) {
  // Handle different call signatures: (hostname, callback) or (hostname, options, callback)
  const isCallbackFirst = typeof optionsOrCallback === 'function';
  const cb = isCallbackFirst ? optionsOrCallback : callback;
  const opts = isCallbackFirst ? {} : (optionsOrCallback || {});
  
  // Simply return the hostname - TCP connection will resolve DNS automatically
  // This is safe because SMTP connections work with hostnames directly
  const result = { address: hostname, family: opts.family || 4 };
  
  if (cb) {
    // Call callback synchronously (as nodemailer expects)
    try {
      cb(null, hostname, 4);
    } catch (e) {
      // Ignore callback errors
    }
    return;
  }
  
  // Return promise for promise-based calls
  return Promise.resolve(result);
};

// Also set up for unenv's internal use
if (typeof (globalThis as any).process === 'undefined') {
  (globalThis as any).process = {};
}
if (typeof (globalThis as any).process.binding === 'undefined') {
  (globalThis as any).process.binding = (name: string) => {
    if (name === 'cares_wrap') {
      return {
        getaddrinfo: (hostname: string, callback: Function) => {
          callback(null, [{ address: hostname, family: 4 }]);
        }
      };
    }
    return {};
  };
}

import nodemailer from "npm:nodemailer@6.9.7";

// Inline templates to avoid import issues
const invoiceTemplate = (data: any) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <h1>Fatura #${data.invoiceNumber || 'N/A'}</h1>
    <p>Cliente: ${data.customer?.name || 'N/A'}</p>
    <p>Total: ${data.total || 'N/A'}</p>
  </div>
`;

const receiptTemplate = (data: any) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <h1>Recibo #${data.invoiceNumber || 'N/A'}</h1>
    <p>Cliente: ${data.customer?.name || 'N/A'}</p>
    <p>Total: ${data.total || 'N/A'}</p>
    <p>Método: ${data.paymentMethod || 'N/A'}</p>
  </div>
`;

const welcomeTemplate = (data: any) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <h1>Bem-vindo à ${data.companyName || 'PortaControl'}!</h1>
    <p>Olá,</p>
    <p>Obrigado por se juntar a nós. Seu plano <strong>${data.planName || 'N/A'}</strong> está ativo.</p>
  </div>
`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestRequest {
  to_email: string;
  from_email?: string;
  from_name?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  use_tls?: boolean;
  company_id?: string;
  type?: 'simple' | 'invoice' | 'receipt' | 'welcome';
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  console.log(`[Test SMTP] Request received: ${req.method} ${new Date().toISOString()}`);
  
  try {
    let payload: TestRequest;
    try {
      payload = await req.json();
    } catch (parseError: any) {
      console.error("[Test SMTP] JSON parse error:", parseError);
      return new Response(
        JSON.stringify({ success: false, error: "Invalid JSON body", details: parseError?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { to_email, from_email, from_name, host, port, username, password, company_id, type = 'simple' } = payload;

    console.log(`Testing SMTP connection for ${to_email} with type: ${type}, company_id: ${company_id || 'NONE'}`);

    // Validate required fields
    if (!to_email) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing required field: to_email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to_email)) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid to_email address format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Try to get SMTP configuration (custom or global)
    let smtpConfig = null;
    let finalFromEmail = from_email || "info@portacontrol.com";
    let finalFromName = from_name || "PortaControl";
    let companyName = finalFromName;

    // 1. Try to get company SMTP if all required fields are provided
    // Check if host, port, username, and password are all truthy (not empty/undefined)
    if (host && port && username && password) {
      // Custom SMTP configured (either company or direct)
      smtpConfig = { 
        host: String(host).trim(), 
        port: typeof port === 'number' ? port : parseInt(String(port)), 
        username: String(username).trim(), 
        password: String(password).trim() 
      };
      finalFromEmail = from_email || "info@portacontrol.com";
      finalFromName = from_name || "PortaControl";
      console.log(`[Test SMTP] Using custom SMTP: ${smtpConfig.host}:${smtpConfig.port}`);
    } else if (company_id) {
      // Company ID provided but no custom SMTP - try to fetch company name and use global SMTP
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        
        if (!supabaseUrl || !supabaseKey) {
          console.error(`[Test SMTP] Missing environment variables: SUPABASE_URL=${!!supabaseUrl}, SUPABASE_SERVICE_ROLE_KEY=${!!supabaseKey}`);
        } else {
          const supabase = createClient(supabaseUrl, supabaseKey);

          const { data: companyData, error: companyError } = await supabase
            .from('companies')
            .select('name')
            .eq('id', company_id)
            .maybeSingle();

          if (companyError) {
            console.error(`[Test SMTP] Error fetching company data:`, companyError);
          } else if (companyData) {
            companyName = companyData.name;
            finalFromName = from_name || companyData.name;
          }
        }
      } catch (err) {
        console.error(`[Test SMTP] Error fetching company data:`, err);
      }
    }

    // 2. If no custom SMTP, try global SMTP
    if (!smtpConfig) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        
        if (!supabaseUrl || !supabaseKey) {
          console.error(`[Test SMTP] Missing environment variables for global SMTP: SUPABASE_URL=${!!supabaseUrl}, SUPABASE_SERVICE_ROLE_KEY=${!!supabaseKey}`);
        } else {
          const supabase = createClient(supabaseUrl, supabaseKey);

          // Use direct query with SERVICE_ROLE_KEY (bypasses RLS)
          // Note: RPC function get_system_setting requires authenticated user with super_admin role,
          // but Edge Functions using SERVICE_ROLE_KEY don't have auth.uid(), so we use direct query instead
          console.log("[Test SMTP] Fetching SMTP config via direct query with SERVICE_ROLE_KEY...");
          let activeSmtp = null;
          
          try {
            const { data: globalSettings, error: settingsError } = await supabase
              .from('system_settings')
              .select('value')
              .eq('key', 'smtp_config')
              .maybeSingle();

            if (settingsError) {
              console.error("[Test SMTP] Error fetching global SMTP settings:", settingsError);
            } else if (globalSettings?.value) {
              activeSmtp = globalSettings.value;
              console.log("[Test SMTP] ✅ Fetched SMTP config via direct query");
            } else {
              console.log("[Test SMTP] No SMTP config found in system_settings");
            }
          } catch (queryErr) {
            console.error("[Test SMTP] Error in direct query:", queryErr);
          }

          if (activeSmtp) {
            // Parse if string
            if (typeof activeSmtp === 'string') {
              try {
                activeSmtp = JSON.parse(activeSmtp);
              } catch (e) {
                console.error("[Test SMTP] Failed to parse global SMTP settings JSON:", e);
                activeSmtp = null;
              }
            }

            if (activeSmtp && activeSmtp.host && activeSmtp.port && activeSmtp.username && activeSmtp.password) {
              smtpConfig = {
                host: activeSmtp.host,
                port: activeSmtp.port,
                username: activeSmtp.username,
                password: activeSmtp.password
              };
              finalFromEmail = activeSmtp.from_email || "info@portacontrol.com";
              finalFromName = activeSmtp.from_name || companyName || "PortaControl";
              console.log(`[Test SMTP] Using global SMTP: ${activeSmtp.host}:${activeSmtp.port}`);
            } else {
              console.log("[Test SMTP] Global SMTP settings incomplete or missing required fields");
            }
          } else {
            console.log("[Test SMTP] No global SMTP settings found");
          }
        }
      } catch (err) {
        console.error("[Test SMTP] Error fetching global SMTP:", err);
      }
    }

    // 3. If still no SMTP config, return error
    if (!smtpConfig) {
      return new Response(
        JSON.stringify({ success: false, error: "No SMTP configuration found. Please configure SMTP settings first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate SMTP config fields before creating transporter
    if (!smtpConfig.host || !smtpConfig.port || !smtpConfig.username || !smtpConfig.password) {
      console.error("[Test SMTP] ❌ SMTP config incomplete:", {
        hasHost: !!smtpConfig.host,
        hasPort: !!smtpConfig.port,
        hasUsername: !!smtpConfig.username,
        hasPassword: !!smtpConfig.password
      });
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Configuração SMTP incompleta. Verifique se host, port, username e password estão configurados." 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate port is a number
    let portNum: number;
    try {
      portNum = typeof smtpConfig.port === 'string' ? parseInt(smtpConfig.port, 10) : Number(smtpConfig.port);
      if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
        console.error("[Test SMTP] ❌ Invalid port number:", smtpConfig.port);
        return new Response(
          JSON.stringify({ success: false, error: "Número de porta inválido (deve estar entre 1 e 65535)" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      console.log(`[Test SMTP] ✅ Port validated: ${portNum}`);
    } catch (portErr: any) {
      console.error("[Test SMTP] ❌ Error validating port:", portErr);
      return new Response(
        JSON.stringify({ success: false, error: "Erro ao validar porta SMTP" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create transporter with error handling
    let transporter;
    try {
      console.log(`[Test SMTP] Creating transporter for ${smtpConfig.host}:${portNum}`);
      console.log(`[Test SMTP] Username: ${smtpConfig.username}, Password length: ${smtpConfig.password?.length || 0}`);
      
      // Create transporter with explicit DNS lookup override
      // Use direct connection - DNS will be resolved at TCP level
      const transportConfig: any = {
        host: String(smtpConfig.host).trim(),
        port: portNum,
        secure: portNum === 465, // True for 465, false for 587 (implies STARTTLS)
        auth: {
          user: String(smtpConfig.username).trim(),
          pass: String(smtpConfig.password).trim(),
        },
        tls: {
          rejectUnauthorized: false
        },
        socketTimeout: 10000,
        connectionTimeout: 10000
      };
      
      // Override DNS lookup to use our polyfill
      if ((globalThis as any).dns && (globalThis as any).dns.lookup) {
        transportConfig.dns = {
          lookup: (globalThis as any).dns.lookup
        };
      }
      
      transporter = nodemailer.createTransport(transportConfig);
      console.log("[Test SMTP] ✅ Transporter created successfully");
    } catch (transporterErr: any) {
      console.error("[Test SMTP] ❌ Error creating transporter:", transporterErr);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Erro ao criar conexão SMTP: ${transporterErr?.message || 'Erro desconhecido'}` 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify connection first (with better error handling)
    try {
      console.log("[Test SMTP] Verifying SMTP connection...");
      await transporter.verify();
      console.log("[Test SMTP] ✅ SMTP Connection verification successful");
    } catch (verifyError: any) {
      console.error("[Test SMTP] ❌ SMTP Verification failed:", verifyError);
      console.error("[Test SMTP] Verification error code:", verifyError?.code);
      console.error("[Test SMTP] Verification error message:", verifyError?.message);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Falha na verificação SMTP: ${verifyError?.message || 'Não foi possível conectar ao servidor SMTP'}`,
          details: verifyError?.code || 'UNKNOWN',
          host: smtpConfig.host,
          port: portNum
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const fromAddress = finalFromName ? `"${finalFromName}" <${finalFromEmail}>` : finalFromEmail;
    
    // Set reply-to if using global SMTP
    let replyTo = null;
    if (companyName && (!host || !port || !username || !password)) {
      // Using global SMTP, set reply-to
      const replyToName = companyName.toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
      replyTo = `${replyToName}@portacontrol.com`;
    }

    // Prepare email content based on type
    let subject = "Teste de Conexão SMTP - EASYHOST";
    let html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h1 style="color: #1a202c; text-align: center;">✅ Conexão SMTP OK!</h1>
        <p>Olá,</p>
        <p>Este é um email de teste enviado pelo sistema <strong>EASYHOST</strong>.</p>
        <p>Se você recebeu este email, significa que suas configurações de SMTP estão corretas e funcionando.</p>
        <hr style="border: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #718096; font-size: 12px; text-align: center;">
          Enviado em: ${new Date().toLocaleString('pt-PT')}
        </p>
      </div>
    `;

    // Use templates for invoice/receipt/welcome
    if (type === 'invoice') {
      subject = "Teste de Fatura - EASYHOST";
      html = invoiceTemplate({
        invoiceNumber: '00001',
        customer: { name: 'Cliente Teste', address: 'Rua de Teste, 123', city: 'Maputo', nuit: '123456789' },
        total: '2.500,00 MZN'
      });
    } else if (type === 'receipt') {
      subject = "Teste de Recibo - EASYHOST";
      html = receiptTemplate({
        invoiceNumber: '00001',
        customer: { name: 'Cliente Teste', address: 'Rua de Teste, 123', city: 'Maputo', nuit: '123456789' },
        total: '2.500,00 MZN',
        paymentMethod: 'M-Pesa'
      });
    } else if (type === 'welcome') {
      subject = "Bem-vindo ao EASYHOST! (Teste)";
      html = welcomeTemplate({
        companyName: 'Empresa Teste',
        planName: 'Plano Profissional',
        userEmail: to_email
      });
    }

    // Generate PDF attachment for invoice/receipt
    const attachments = [];
    if (type === 'invoice' || type === 'receipt') {
      try {
        // Call generate-pdf function
        const pdfResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-pdf`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`
          },
          body: JSON.stringify({
            type: type,
            data: {
              invoiceNumber: '00001',
              issueDate: new Date().toLocaleDateString('pt-PT'),
              dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('pt-PT'),
              paymentDate: new Date().toLocaleDateString('pt-PT'),
              customer: {
                name: 'Cliente Teste',
                address: 'Rua de Teste, 123',
                city: 'Maputo',
                nuit: '123456789'
              },
              items: [
                {
                  description: 'Plano Profissional',
                  subtext: 'Mensalidade - Janeiro 2026',
                  quantity: 1,
                  unitPrice: '2.500,00 MZN',
                  amount: '2.500,00 MZN'
                }
              ],
              subtotal: '2.500,00 MZN',
              total: '2.500,00 MZN'
            },
            filename: `${type === 'invoice' ? 'Fatura' : 'Recibo'}_Teste.pdf`
          })
        });

        const pdfResult = await pdfResponse.json();
        if (pdfResult.success && pdfResult.pdf) {
          attachments.push({
            filename: `${type === 'invoice' ? 'Fatura' : 'Recibo'}_Teste.pdf`,
            content: pdfResult.pdf,
            encoding: 'base64'
          });
        }
      } catch (pdfError) {
        console.error('Error generating PDF:', pdfError);
        // Continue without PDF attachment
      }
    }

    const mailOptions: any = {
      from: fromAddress,
      to: to_email,
      subject: subject,
      html: html,
      attachments: attachments
    };

    if (replyTo) {
      mailOptions.replyTo = replyTo;
    }

    try {
      console.log(`[Test SMTP] Sending test email to ${to_email}...`);
      const info = await transporter.sendMail(mailOptions);
      console.log("[Test SMTP] ✅ Test email sent successfully:", info.messageId);

      return new Response(
        JSON.stringify({ success: true, message: "Conexão estabelecida e email enviado!", type: type }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } catch (sendError: any) {
      console.error("[Test SMTP] ❌ Error sending email:", sendError);
      console.error("[Test SMTP] Send error code:", sendError?.code);
      console.error("[Test SMTP] Send error message:", sendError?.message);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Erro ao enviar email: ${sendError?.message || 'Falha desconhecida'}`,
          details: sendError?.code || 'SEND_ERROR'
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error: any) {
    console.error("[Test SMTP] ❌ Unhandled error:", error);
    console.error("[Test SMTP] Error stack:", error.stack);
    console.error("[Test SMTP] Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
    
    const errorMessage = error?.message || error?.toString() || "Erro desconhecido ao testar SMTP";
    
    // Try to return 400 instead of 500 when possible (validation errors, etc)
    const isValidationError = errorMessage.includes("Missing") || 
                              errorMessage.includes("Invalid") || 
                              errorMessage.includes("obrigatório") ||
                              errorMessage.includes("required");
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage,
        details: error?.stack ? error.stack.substring(0, 500) : undefined
      }),
      { 
        status: isValidationError ? 400 : 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
