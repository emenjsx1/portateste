import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS, DELETE, PUT",
};

interface WhatsAppRequest {
  action: "send-message" | "get-qr" | "check-status" | "create-instance" | "check-number" | "logout-instance" | "delete-instance" | "get-status" | "logout" | "process-queue" | "add-to-queue" | "configure-webhook";
  instance_name?: string;
  phone?: string;
  message?: string;
  company_id?: string;
  instance_id?: string;
  visitor_id?: string;
  phones?: string[];
  mediaUrl?: string;
  messageType?: "text" | "image" | "video" | "document" | "audio";
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Fetch credentials from database with environment variable fallbacks
    let EVOLUTION_API_URL = Deno.env.get("EVOLUTION_API_URL");
    let EVOLUTION_API_KEY = Deno.env.get("EVOLUTION_API_KEY");

    try {
      const { data: configData } = await supabase
        .from('system_integrations')
        .select('config')
        .eq('service_name', 'evolution_api')
        .maybeSingle();

      if (configData?.config) {
        const config = configData.config as any;
        if (config.baseUrl) EVOLUTION_API_URL = config.baseUrl;
        if (config.apiKey) EVOLUTION_API_KEY = config.apiKey;
        console.log("Using Evolution API credentials from database");
      }
    } catch (err) {
      console.error("Error fetching Evolution API config from DB:", err);
    }

    // Sanitize URL (remove trailing slash)
    if (EVOLUTION_API_URL && EVOLUTION_API_URL.endsWith('/')) {
      EVOLUTION_API_URL = EVOLUTION_API_URL.slice(0, -1);
    }

    if (!EVOLUTION_API_URL || !EVOLUTION_API_KEY) {
      console.error("Evolution API not configured");
      return new Response(
        JSON.stringify({ error: "WhatsApp service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }



    const body: WhatsAppRequest = await req.json();
    let { action, instance_name, phone, message, company_id, instance_id, visitor_id, phones, mediaUrl, messageType } = body;

    // Use instanceId fallback if instance_id is missing (from client calls)
    const effectiveInstanceId = instance_id || (body as any).instanceId;

    // Resolve instance_name and potentially instance-specific credentials
    if (effectiveInstanceId || instance_name) {
      const query = supabase.from('whatsapp_instances').select('*');
      if (effectiveInstanceId) query.eq('id', effectiveInstanceId);
      else query.eq('instance_name', instance_name);

      const { data: instData } = await query.maybeSingle();

      if (instData) {
        if (!instance_name) instance_name = instData.instance_name;

        // WHITE LABEL: Use instance-specific credentials if available
        if (instData.evolution_api_url) {
          EVOLUTION_API_URL = instData.evolution_api_url;
          console.log(`Using instance-specific API URL: ${EVOLUTION_API_URL}`);
        }
        if (instData.evolution_api_key) {
          EVOLUTION_API_KEY = instData.evolution_api_key;
          console.log(`Using instance-specific API Key for: ${instance_name}`);
        }
      }
    }

    console.log(`WhatsApp action: ${action}, instance: ${instance_name}`);

    const headers = {
      "Content-Type": "application/json",
      "apikey": EVOLUTION_API_KEY,
    };

    let response;
    let result;

    const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

    const wrapError = (status: number, payload: unknown) =>
      new Response(JSON.stringify(payload), { status, headers: jsonHeaders });

    const getMessageFromEvolution = (r: any): string | undefined => {
      const direct = r?.message;
      if (typeof direct === "string") return direct;
      const arr = r?.response?.message;
      if (Array.isArray(arr) && typeof arr[0] === "string") return arr[0];
      return undefined;
    };

    const suggestInstanceName = (base?: string) => {
      const suffix = crypto.randomUUID().slice(0, 4);
      return `${(base || "instance").trim() || "instance"}-${suffix}`;
    };

    // Helper function to send a single message via Evolution API
    const sendSingleMessage = async (instanceName: string, phoneNumber: string, text: string, mediaUrl?: string, messageType: string = 'text') => {
      let cleanPhone = phoneNumber.replace(/\D/g, "");

      // Auto-fix for Mozambique numbers (9 digits starting with 8 or 9 -> add 258)
      if (cleanPhone.length === 9 && (cleanPhone.startsWith('8') || cleanPhone.startsWith('9'))) {
        cleanPhone = '258' + cleanPhone;
      }

      // Check if number exists on WhatsApp
      const checkResponse = await fetch(`${EVOLUTION_API_URL}/chat/whatsappNumbers/${instanceName}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ numbers: [cleanPhone] }),
      });

      const checkResult = await checkResponse.json();
      const numberExists = Array.isArray(checkResult) && checkResult.length > 0 && checkResult[0]?.exists === true;

      if (!numberExists) {
        throw new Error(`O número ${cleanPhone} não está registado no WhatsApp`);
      }

      let endpoint = `${EVOLUTION_API_URL}/message/sendText/${instanceName}`;
      let payload: any = { number: cleanPhone, text };

      if (messageType !== 'text' && mediaUrl) {
        endpoint = `${EVOLUTION_API_URL}/message/sendMedia/${instanceName}`;
        payload = {
          number: cleanPhone,
          media: mediaUrl,
          mediatype: messageType, // image, video, document, audio
          caption: text
        }
      }

      // Send the message
      const sendResponse = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const sendResult = await sendResponse.json();

      if (!sendResponse.ok) {
        throw new Error(sendResult?.message || "Falha ao enviar mensagem");
      }

      return { success: true, messageId: sendResult?.key?.id, result: sendResult };
    };

    // Webhook URL for receiving incoming messages
    const WEBHOOK_URL = `${SUPABASE_URL}/functions/v1/whatsapp-webhook`;

    switch (action) {
      case "create-instance": {
        console.log("Creating new instance:", instance_name);

        // Create instance with webhook configuration
        response = await fetch(`${EVOLUTION_API_URL}/instance/create`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            instanceName: instance_name,
            qrcode: true,
            integration: "WHATSAPP-BAILEYS",
            // Configure webhook automatically
            webhook: {
              url: WEBHOOK_URL,
              webhook_by_events: false,
              webhook_base64: false,
              events: [
                "MESSAGES_UPSERT",
                "MESSAGES_UPDATE",
                "MESSAGES_DELETE",
                "SEND_MESSAGE",
                "CONNECTION_UPDATE",
                "CONTACTS_UPSERT",
                "CONTACTS_UPDATE",
                "PRESENCE_UPDATE",
                "CHATS_UPSERT",
                "CHATS_UPDATE",
                "CHATS_DELETE",
                "GROUPS_UPSERT",
                "GROUPS_UPDATE",
                "GROUP_PARTICIPANTS_UPDATE",
                "CALL",
                "TYPEBOT_START",
                "TYPEBOT_CHANGE_STATUS"
              ]
            }
          }),
        });

        result = await response.json();
        console.log(`Evolution API Response (${response.status}):`, JSON.stringify(result));

        if (!response.ok) {
          const msg = getMessageFromEvolution(result);
          console.error(`Evolution API Error Message: ${msg}`);
          const isAlreadyInEvolution = response.status === 403 && msg?.toLowerCase().includes("already in use");

          if (!isAlreadyInEvolution) {
            return wrapError(400, {
              error: "EVOLUTION_API_ERROR",
              status: response.status,
              response: result,
            });
          }
          console.log("Instance already exists in Evolution API, proceeding to sync with database");
        }

        console.log(`Webhook configured automatically: ${WEBHOOK_URL}`);

        // Update database with instance name
        if (instance_name) {
          const { error: dbError } = await supabase
            .from('whatsapp_instances')
            .upsert({
              instance_name: instance_name,
              company_id: company_id || null, // Allow null for global instances
              status: 'qr_ready', // Set to qr_ready initially
              evolution_api_url: EVOLUTION_API_URL,
              evolution_api_key: EVOLUTION_API_KEY
            }, { onConflict: 'instance_name' });

          if (dbError) {
            console.error("Error upserting to database:", dbError);
            return wrapError(500, {
              error: "DATABASE_ERROR",
              message: "Falha ao gravar instância na base de dados",
              details: dbError.message
            });
          }
        }

        return new Response(JSON.stringify(result), { status: 200, headers: jsonHeaders });
      }

      case "configure-webhook": {
        // Manual webhook configuration for existing instances
        console.log("[WhatsApp] Configuring webhook for:", instance_name);
        console.log("[WhatsApp] Webhook URL:", WEBHOOK_URL);
        console.log("[WhatsApp] Evolution API URL:", EVOLUTION_API_URL);

        if (!instance_name) {
          return wrapError(400, { error: "instance_name is required" });
        }

        // Verificar se a instância existe primeiro
        try {
          const checkResponse = await fetch(`${EVOLUTION_API_URL}/instance/connectionState/${instance_name}`, {
            method: "GET",
            headers,
          });

          if (!checkResponse.ok && checkResponse.status === 404) {
            console.error(`[WhatsApp] ❌ Instance ${instance_name} not found in Evolution API`);
            return wrapError(404, { 
              error: "INSTANCE_NOT_FOUND", 
              message: `Instância ${instance_name} não encontrada no Evolution API. Verifique se a instância existe e está conectada.`
            });
          }
        } catch (checkErr: any) {
          console.error("[WhatsApp] Error checking instance:", checkErr);
          // Continuar mesmo se a verificação falhar
        }

        try {
          // O Evolution API requer que o webhook seja enviado dentro de um objeto "webhook"
          // ou diretamente com as propriedades, dependendo da versão da API
          // Vamos tentar primeiro o formato direto (v1) e depois o formato com objeto webhook (v2)
          const webhookPayloadV1 = {
            url: WEBHOOK_URL,
            webhook_by_events: false,
            webhook_base64: false,
            events: [
              "MESSAGES_UPSERT",
              "MESSAGES_UPDATE",
              "MESSAGES_DELETE",
              "SEND_MESSAGE",
              "CONNECTION_UPDATE",
              "CONTACTS_UPSERT",
              "CONTACTS_UPDATE",
              "PRESENCE_UPDATE",
              "CHATS_UPSERT",
              "CHATS_UPDATE",
              "CHATS_DELETE",
              "GROUPS_UPSERT",
              "GROUPS_UPDATE",
              "GROUP_PARTICIPANTS_UPDATE",
              "CALL"
            ]
          };

          // Formato alternativo (v2) - com objeto webhook
          const webhookPayloadV2 = {
            webhook: {
              url: WEBHOOK_URL,
              webhook_by_events: false,
              webhook_base64: false,
              events: [
                "MESSAGES_UPSERT",
                "MESSAGES_UPDATE",
                "MESSAGES_DELETE",
                "SEND_MESSAGE",
                "CONNECTION_UPDATE",
                "CONTACTS_UPSERT",
                "CONTACTS_UPDATE",
                "PRESENCE_UPDATE",
                "CHATS_UPSERT",
                "CHATS_UPDATE",
                "CHATS_DELETE",
                "GROUPS_UPSERT",
                "GROUPS_UPDATE",
                "GROUP_PARTICIPANTS_UPDATE",
                "CALL"
              ]
            }
          };

          // O erro indica que precisa da propriedade "webhook", então vamos usar o endpoint /instance/update
          // que aceita atualizar a instância com o objeto webhook (mesmo formato usado em create-instance)
          console.log("[WhatsApp] Attempting to update instance with webhook configuration...");
          
          const updatePayload = {
            webhook: {
              url: WEBHOOK_URL,
              webhook_by_events: false,
              webhook_base64: false,
              events: webhookPayloadV1.events
            }
          };
          
          console.log("[WhatsApp] Update payload:", JSON.stringify(updatePayload, null, 2));
          
          response = await fetch(`${EVOLUTION_API_URL}/instance/update/${instance_name}`, {
            method: "PUT",
            headers,
            body: JSON.stringify(updatePayload),
          });

          // Se falhar, tentar o endpoint /webhook/set com formato direto (fallback)
          if (!response.ok) {
            const errorText = await response.text();
            console.log("[WhatsApp] Update endpoint failed, trying /webhook/set with direct format...");
            console.log("[WhatsApp] Error from update:", errorText);
            
            response = await fetch(`${EVOLUTION_API_URL}/webhook/set/${instance_name}`, {
              method: "POST",
              headers,
              body: JSON.stringify(webhookPayloadV1),
            });
          }

          // Tentar parsear JSON, mas se falhar, usar texto
          let result: any;
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            result = await response.json();
          } else {
            const text = await response.text();
            try {
              result = JSON.parse(text);
            } catch {
              result = { message: text, raw: text };
            }
          }

          console.log("[WhatsApp] Evolution API response status:", response.status);
          console.log("[WhatsApp] Evolution API response:", JSON.stringify(result, null, 2));

          if (!response.ok) {
            const errorMsg = result?.message || result?.error || result?.raw || `HTTP ${response.status}`;
            console.error(`[WhatsApp] ❌ Failed to configure webhook: ${errorMsg}`);
            return wrapError(400, { 
              error: "EVOLUTION_API_ERROR", 
              status: response.status, 
              response: result,
              message: errorMsg
            });
          }

          console.log("[WhatsApp] ✅ Webhook configured successfully");
          return new Response(JSON.stringify({ success: true, webhook_url: WEBHOOK_URL, result }), { status: 200, headers: jsonHeaders });
        } catch (fetchErr: any) {
          console.error("[WhatsApp] ❌ Exception configuring webhook:", fetchErr);
          return wrapError(500, { 
            error: "FETCH_ERROR", 
            message: fetchErr.message || "Failed to configure webhook",
            details: fetchErr.stack
          });
        }
      }

      case "get-qr": {
        console.log("Getting QR code for:", instance_name);
        response = await fetch(`${EVOLUTION_API_URL}/instance/connect/${instance_name}`, {
          method: "GET",
          headers,
        });
        result = await response.json();
        console.log(`QR code response (${response.status}):`, JSON.stringify(result));

        if (!response.ok) {
          // If instance is already connected, sync status and return connected state
          const msg = result?.message || result?.response?.message || "";
          if (response.status === 403 && (msg.includes("already connected") || msg.includes("Instance already connected"))) {
            console.log("Instance already connected in Evolution API, syncing status...");

            // Sync status to connected
            await supabase
              .from('whatsapp_instances')
              .update({
                status: 'connected',
                updated_at: new Date().toISOString()
              })
              .eq('instance_name', instance_name!);

            return new Response(JSON.stringify({
              status: "connected",
              instance: { state: "CONNECTED" },
              message: "Instância já conectada"
            }), { status: 200, headers: jsonHeaders });
          }

          return wrapError(400, { error: "EVOLUTION_API_ERROR", status: response.status, response: result });
        }

        // Normalize response for frontend
        const normalized = {
          ...result,
          base64: result.base64 || result.qrcode?.base64 || result.instance?.qrcode?.base64,
          code: result.code || result.qrcode?.code || result.instance?.qrcode?.code
        };

        return new Response(JSON.stringify(normalized), { status: 200, headers: jsonHeaders });
      }

      case "check-status":
      case "get-status": {
        console.log("Checking status for:", instance_name);
        response = await fetch(`${EVOLUTION_API_URL}/instance/connectionState/${instance_name}`, {
          method: "GET",
          headers,
        });

        if (!response.ok) {
          // Specially handle 404 (Instance Not Found)
          if (response.status === 404) {
            console.log(`Instance ${instance_name} not found in Evolution API (404). Marking as disconnected.`);

            // Sync DB to disconnected
            await supabase
              .from('whatsapp_instances')
              .update({
                status: 'disconnected',
                qr_code: null
              })
              .eq('instance_name', instance_name!);

            return new Response(JSON.stringify({
              instance: { state: "disconnected" },
              state: "disconnected"
            }), { status: 200, headers: jsonHeaders });
          }

          result = await response.json().catch(() => ({ error: "Failed to parse JSON" }));
          console.error(`Check status failed for ${instance_name}: ${response.status}`, JSON.stringify(result));

          return wrapError(400, {
            error: "EVOLUTION_API_ERROR",
            status: response.status,
            response: result,
            message: "Falha ao verificar status na Evolution API"
          });
        }

        result = await response.json();
        console.log("Status response:", result);

        // SYNC WITH DATABASE
        const state = result.instance?.state || result.state || "";
        const dbStatus = state === "open" ? "connected" : state === "connecting" ? "connecting" : "disconnected";
        const phoneNumber = result.instance?.ownerJid?.split('@')[0] || result.instance?.number || null;

        // IMPORTANTE: Quando a instância é conectada, garantir que o webhook está configurado
        if (dbStatus === "connected" && instance_name) {
          console.log(`[WhatsApp] Instance ${instance_name} is connected! Ensuring webhook is configured...`);
          
          try {
            // Usar o mesmo método que funciona: tentar /instance/update primeiro
            const updatePayload = {
              webhook: {
                url: WEBHOOK_URL,
                webhook_by_events: false,
                webhook_base64: false,
                events: [
                  "MESSAGES_UPSERT",
                  "MESSAGES_UPDATE",
                  "MESSAGES_DELETE",
                  "SEND_MESSAGE",
                  "CONNECTION_UPDATE",
                  "CONTACTS_UPSERT",
                  "CONTACTS_UPDATE",
                  "PRESENCE_UPDATE",
                  "CHATS_UPSERT",
                  "CHATS_UPDATE",
                  "CHATS_DELETE",
                  "GROUPS_UPSERT",
                  "GROUPS_UPDATE",
                  "GROUP_PARTICIPANTS_UPDATE",
                  "CALL"
                ]
              }
            };

            let webhookResponse = await fetch(`${EVOLUTION_API_URL}/instance/update/${instance_name}`, {
              method: "PUT",
              headers,
              body: JSON.stringify(updatePayload),
            });

            // Se falhar, tentar /webhook/set como fallback
            if (!webhookResponse.ok) {
              console.log(`[WhatsApp] Update endpoint failed, trying /webhook/set...`);
              const directPayload = {
                url: WEBHOOK_URL,
                webhook_by_events: false,
                webhook_base64: false,
                events: updatePayload.webhook.events
              };
              
              webhookResponse = await fetch(`${EVOLUTION_API_URL}/webhook/set/${instance_name}`, {
                method: "POST",
                headers,
                body: JSON.stringify(directPayload),
              });
            }

            const webhookResult = await webhookResponse.json().catch(() => ({}));
            
            if (webhookResponse.ok) {
              console.log(`[WhatsApp] ✅ Webhook configured automatically for ${instance_name}: ${WEBHOOK_URL}`);
            } else {
              console.error(`[WhatsApp] ⚠️ Failed to configure webhook:`, webhookResult);
            }
          } catch (webhookErr: any) {
            console.error(`[WhatsApp] ⚠️ Error configuring webhook:`, webhookErr);
            // Não falhar o request principal se o webhook falhar
          }
        }

        await supabase
          .from('whatsapp_instances')
          .update({
            status: dbStatus,
            phone_number: phoneNumber,
            updated_at: new Date().toISOString()
          })
          .eq('instance_name', instance_name!);

        // IMPORTANTE: Quando a instância é conectada, garantir que o webhook está configurado
        if (dbStatus === "connected" && instance_name) {
          console.log(`[WhatsApp] Instance ${instance_name} is connected! Ensuring webhook is configured...`);
          
          try {
            const webhookResponse = await fetch(`${EVOLUTION_API_URL}/webhook/set/${instance_name}`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                url: WEBHOOK_URL,
                webhook_by_events: false,
                webhook_base64: false,
                events: [
                  "MESSAGES_UPSERT",
                  "MESSAGES_UPDATE",
                  "MESSAGES_DELETE",
                  "SEND_MESSAGE",
                  "CONNECTION_UPDATE",
                  "CONTACTS_UPSERT",
                  "CONTACTS_UPDATE",
                  "PRESENCE_UPDATE",
                  "CHATS_UPSERT",
                  "CHATS_UPDATE",
                  "CHATS_DELETE",
                  "GROUPS_UPSERT",
                  "GROUPS_UPDATE",
                  "GROUP_PARTICIPANTS_UPDATE",
                  "CALL"
                ]
              }),
            });

            const webhookResult = await webhookResponse.json();
            
            if (webhookResponse.ok) {
              console.log(`[WhatsApp] ✅ Webhook configured automatically for ${instance_name}: ${WEBHOOK_URL}`);
            } else {
              console.error(`[WhatsApp] ⚠️ Failed to configure webhook:`, webhookResult);
            }
          } catch (webhookErr: any) {
            console.error(`[WhatsApp] ⚠️ Error configuring webhook:`, webhookErr);
            // Não falhar o request principal se o webhook falhar
          }
        }

        return new Response(JSON.stringify(result), { status: 200, headers: jsonHeaders });
      }

      case "logout":
      case "logout-instance": {
        console.log("Logging out instance:", instance_name);
        response = await fetch(`${EVOLUTION_API_URL}/instance/logout/${instance_name}`, {
          method: "DELETE",
          headers,
        });
        result = await response.json();
        console.log("Logout response:", result);

        return new Response(JSON.stringify(result), { status: 200, headers: jsonHeaders });
      }

      case "delete-instance": {
        console.log("Deleting instance from Evolution API:", instance_name);
        response = await fetch(`${EVOLUTION_API_URL}/instance/delete/${instance_name}`, {
          method: "DELETE",
          headers,
        });
        result = await response.json();
        console.log("Delete response:", result);

        // Delete from database after Evolution API deletion
        if (instance_id) {
          const { error: dbError } = await supabase
            .from('whatsapp_instances')
            .delete()
            .eq('id', instance_id);

          if (dbError) {
            console.error("Error deleting from database:", dbError);
            return wrapError(500, { error: "Failed to delete from database", details: dbError.message });
          }
        }

        return new Response(JSON.stringify({ success: true, evolution_response: result }), { status: 200, headers: jsonHeaders });
      }

      case "check-number": {
        if (!phone) {
          return wrapError(400, { error: "Phone is required" });
        }

        console.log(`Checking if number ${phone} exists on WhatsApp via ${instance_name}`);

        let checkPhone = phone.replace(/\D/g, "");

        // Auto-fix for Mozambique numbers
        if (checkPhone.length === 9 && (checkPhone.startsWith('8') || checkPhone.startsWith('9'))) {
          checkPhone = '258' + checkPhone;
        }

        response = await fetch(`${EVOLUTION_API_URL}/chat/whatsappNumbers/${instance_name}`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            numbers: [checkPhone],
          }),
        });

        result = await response.json();
        console.log("Number check result:", result);

        if (!response.ok) {
          return wrapError(400, { error: "EVOLUTION_API_ERROR", status: response.status, response: result });
        }

        const numberExists = Array.isArray(result) && result.length > 0 && result[0]?.exists === true;

        return new Response(JSON.stringify({
          exists: numberExists,
          phone: checkPhone,
          details: result
        }), { status: 200, headers: jsonHeaders });
      }

      case "add-to-queue": {
        if (!phones || !message || !company_id || !instance_id) {
          return wrapError(400, { error: "phones, message, company_id and instance_id are required" });
        }

        console.log(`Adding ${phones.length} messages to queue`);

        const queueItems = phones.map((p: string) => ({
          company_id,
          instance_id,
          visitor_id: null,
          phone: p.replace(/\D/g, ""),
          message,
          status: 'pending',
          scheduled_at: new Date().toISOString(),
        }));

        const { data, error } = await supabase
          .from('whatsapp_queue')
          .insert(queueItems)
          .select();

        if (error) {
          console.error("Error adding to queue:", error);
          return wrapError(500, { error: error.message });
        }

        console.log(`Added ${data?.length} items to queue`);
        return new Response(JSON.stringify({ success: true, queued: data?.length }), { status: 200, headers: jsonHeaders });
      }

      case "process-queue": {
        if (!instance_name || !company_id || !instance_id) {
          return wrapError(400, { error: "instance_name, company_id and instance_id are required" });
        }

        console.log(`Processing queue for instance ${instance_name}`);

        // Get pending messages (limit to 10 at a time)
        const { data: pendingMessages, error: fetchError } = await supabase
          .from('whatsapp_queue')
          .select('*')
          .eq('company_id', company_id)
          .eq('instance_id', instance_id)
          .eq('status', 'pending')
          .order('scheduled_at', { ascending: true })
          .limit(10);

        if (fetchError) {
          console.error("Error fetching queue:", fetchError);
          return wrapError(500, { error: fetchError.message });
        }

        if (!pendingMessages || pendingMessages.length === 0) {
          return new Response(JSON.stringify({ success: true, processed: 0, message: "No pending messages" }), { status: 200, headers: jsonHeaders });
        }

        console.log(`Found ${pendingMessages.length} pending messages`);

        let processed = 0;
        let failed = 0;

        for (const msg of pendingMessages) {
          // Mark as sending
          await supabase
            .from('whatsapp_queue')
            .update({ status: 'sending', attempts: msg.attempts + 1 })
            .eq('id', msg.id);

          try {
            const sendResult = await sendSingleMessage(instance_name, msg.phone, msg.message);

            // Mark as sent
            await supabase
              .from('whatsapp_queue')
              .update({
                status: 'sent',
                sent_at: new Date().toISOString(),
                error_message: null
              })
              .eq('id', msg.id);

            // Log the message
            await supabase
              .from('message_logs')
              .insert({
                company_id: msg.company_id,
                instance_id: msg.instance_id,
                visitor_id: msg.visitor_id,
                phone: msg.phone,
                content: msg.message,
                direction: 'outbound',
                channel: 'whatsapp',
                status: 'sent',
                message_id: sendResult.messageId,
              });

            processed++;
            console.log(`Message sent to ${msg.phone}`);

            // Add small delay between messages to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 500));

          } catch (error: any) {
            console.error(`Failed to send to ${msg.phone}:`, error.message);

            const newStatus = msg.attempts + 1 >= msg.max_attempts ? 'failed' : 'pending';

            await supabase
              .from('whatsapp_queue')
              .update({
                status: newStatus,
                error_message: error.message
              })
              .eq('id', msg.id);

            // Log failed attempt
            await supabase
              .from('message_logs')
              .insert({
                company_id: msg.company_id,
                instance_id: msg.instance_id,
                visitor_id: msg.visitor_id,
                phone: msg.phone,
                content: msg.message,
                direction: 'outbound',
                channel: 'whatsapp',
                status: 'failed',
                error_message: error.message,
              });

            failed++;
          }
        }

        console.log(`Queue processing complete: ${processed} sent, ${failed} failed`);
        return new Response(JSON.stringify({ success: true, processed, failed }), { status: 200, headers: jsonHeaders });
      }

      case "send-message": {
        if (!phone || (!message && !mediaUrl)) {
          return wrapError(400, { error: "Phone and message (or media) are required" });
        }

        console.log(`Sending message to ${phone} via ${instance_name}`);

        try {
          const sendResult = await sendSingleMessage(instance_name!, phone, message || "", mediaUrl, messageType || 'text');
          return new Response(JSON.stringify(sendResult.result), { status: 200, headers: jsonHeaders });
        } catch (error: any) {
          return wrapError(400, {
            error: "SEND_FAILED",
            message: error.message,
            phone
          });
        }
      }

      default:
        return wrapError(400, { error: "Invalid action" });
    }
  } catch (error: any) {
    console.error("WhatsApp error:", error);
    return new Response(
      JSON.stringify({
        error: error.message,
        stack: error.stack,
        details: error.details || "No further details"
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
