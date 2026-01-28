import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Webhook endpoint to receive incoming WhatsApp messages from Evolution API
 * 
 * Expected payload from Evolution API:
 * {
 *   "instance": "instance_name",
 *   "data": {
 *     "key": {
 *       "remoteJid": "5511999999999@s.whatsapp.net",
 *       "fromMe": false,
 *       "id": "message_id"
 *     },
 *     "message": {
 *       "conversation": "Hello!"
 *     },
 *     "messageType": "conversation",
 *     "messageTimestamp": 1234567890
 *   },
 *   "event": "messages.upsert"
 * }
 */

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("[WhatsApp Webhook] Request received at", new Date().toISOString());

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("[WhatsApp Webhook] ❌ Supabase not configured");
      return new Response(
        JSON.stringify({ error: "Service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let payload;
    try {
      payload = await req.json();
      console.log("[WhatsApp Webhook] ✅ Payload parsed successfully");
    } catch (e: any) {
      console.error("[WhatsApp Webhook] ❌ Invalid JSON payload received:", e?.message);
      return new Response(
        JSON.stringify({ error: "Invalid JSON", details: e?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[WhatsApp Webhook] Payload structure:", {
      hasEvent: !!payload.event,
      hasType: !!payload.type,
      hasInstance: !!payload.instance,
      hasInstanceName: !!payload.instanceName,
      hasData: !!payload.data,
      keys: Object.keys(payload)
    });

    const event = payload.event || payload.type;
    const instanceName = payload.instance || payload.instanceName;
    const data = payload.data || payload;

    console.log("[WhatsApp Webhook] Extracted:", { event, instanceName, hasData: !!data });

    // Process connection updates
    if (event?.toLowerCase() === "connection.update" || event === "CONNECTION_UPDATE") {
      try {
        const state = data.state || data.status || "";
        console.log(`[WhatsApp Webhook] Connection update for ${instanceName}: ${state}`);

        const dbStatus = state === "open" ? "connected" : state === "connecting" ? "connecting" : "disconnected";

        if (instanceName) {
          // Buscar informações da instância para configurar webhook
          const { data: instanceData } = await supabase
            .from("whatsapp_instances")
            .select("evolution_api_url, evolution_api_key")
            .eq("instance_name", instanceName)
            .maybeSingle();

          const { error: updateError } = await supabase
            .from("whatsapp_instances")
            .update({
              status: dbStatus,
              phone_number: data.number || null,
              updated_at: new Date().toISOString()
            })
            .eq("instance_name", instanceName);

          if (updateError) {
            console.error("[WhatsApp Webhook] Error updating instance status:", updateError);
          } else {
            console.log(`[WhatsApp Webhook] ✅ Instance status updated: ${instanceName} -> ${dbStatus}`);
            
            // IMPORTANTE: Quando a instância é conectada, garantir que o webhook está configurado
            if (dbStatus === "connected" && instanceData) {
              console.log(`[WhatsApp Webhook] Instance connected! Ensuring webhook is configured...`);
              
              const WEBHOOK_URL = `${SUPABASE_URL}/functions/v1/whatsapp-webhook`;
              const EVOLUTION_API_URL = instanceData.evolution_api_url || Deno.env.get("EVOLUTION_API_URL");
              const EVOLUTION_API_KEY = instanceData.evolution_api_key || Deno.env.get("EVOLUTION_API_KEY");
              
              if (EVOLUTION_API_URL && EVOLUTION_API_KEY) {
                try {
                  const webhookHeaders: Record<string, string> = {
                    "Content-Type": "application/json",
                    "apikey": EVOLUTION_API_KEY
                  };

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

                  let webhookResponse = await fetch(`${EVOLUTION_API_URL}/instance/update/${instanceName}`, {
                    method: "PUT",
                    headers: webhookHeaders,
                    body: JSON.stringify(updatePayload),
                  });

                  // Se falhar, tentar /webhook/set como fallback
                  if (!webhookResponse.ok) {
                    console.log(`[WhatsApp Webhook] Update endpoint failed, trying /webhook/set...`);
                    const directPayload = {
                      url: WEBHOOK_URL,
                      webhook_by_events: false,
                      webhook_base64: false,
                      events: updatePayload.webhook.events
                    };
                    
                    webhookResponse = await fetch(`${EVOLUTION_API_URL}/webhook/set/${instanceName}`, {
                      method: "POST",
                      headers: webhookHeaders,
                      body: JSON.stringify(directPayload),
                    });
                  }

                  const webhookResult = await webhookResponse.json().catch(() => ({}));
                  
                  if (webhookResponse.ok) {
                    console.log(`[WhatsApp Webhook] ✅ Webhook configured automatically for ${instanceName}: ${WEBHOOK_URL}`);
                  } else {
                    console.error(`[WhatsApp Webhook] ⚠️ Failed to configure webhook:`, webhookResult);
                  }
                } catch (webhookErr: any) {
                  console.error(`[WhatsApp Webhook] ⚠️ Error configuring webhook:`, webhookErr);
                  // Não falhar o request principal se o webhook falhar
                }
              } else {
                console.warn(`[WhatsApp Webhook] ⚠️ Cannot configure webhook: missing Evolution API credentials`);
              }
            }
          }
        }

        return new Response(
          JSON.stringify({ success: true, message: "Connection status updated" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (err: any) {
        console.error("[WhatsApp Webhook] Error processing connection update:", err);
        return new Response(
          JSON.stringify({ success: true, message: "Connection update processed with errors" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Process message updates (Read Receipts)
    if (event === "MESSAGES_UPDATE" || event === "messages.update") {
      try {
        console.log("[WhatsApp Webhook] Processing message update:", JSON.stringify(data));

        let updates = Array.isArray(data) ? data : [data];

        for (const updateItem of updates) {
          try {
            const messageId = updateItem.key?.id;
            const newStatus = updateItem.update?.status;

            if (messageId && newStatus) {
              // Map Evolution status to our status
              let dbStatus = newStatus.toLowerCase();
              if (dbStatus === 'delivery_ack') dbStatus = 'delivered';
              if (dbStatus === 'server_ack') dbStatus = 'sent';
              if (dbStatus === 'read' || dbStatus === 'played') dbStatus = newStatus.toLowerCase();

              // Only update if legitimate status
              if (['sent', 'delivered', 'read', 'played', 'failed'].includes(dbStatus)) {
                const { error: updateError } = await supabase
                  .from('message_logs')
                  .update({ status: dbStatus })
                  .eq('message_id', messageId);

                if (updateError) {
                  console.error(`[WhatsApp Webhook] Error updating message ${messageId}:`, updateError);
                } else {
                  console.log(`[WhatsApp Webhook] ✅ Updated message ${messageId} to ${dbStatus}`);
                }
              }
            }
          } catch (itemErr: any) {
            console.error("[WhatsApp Webhook] Error processing update item:", itemErr);
            // Continue processing other items
          }
        }

        return new Response(
          JSON.stringify({ success: true, message: "Status updated" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (err: any) {
        console.error("[WhatsApp Webhook] Error processing message update:", err);
        return new Response(
          JSON.stringify({ success: true, message: "Message update processed with errors" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Only process incoming messages
    if (event !== "messages.upsert" && event !== "message") {
      console.log(`[WhatsApp Webhook] Ignoring event: ${event}`);
      return new Response(
        JSON.stringify({ success: true, message: "Event ignored" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[WhatsApp Webhook] Processing incoming message event");

    // Extract message data with better error handling
    let key, remoteJid, fromMe, messageId;
    try {
      key = data.key || {};
      remoteJid = key.remoteJid || data.from || "";
      fromMe = key.fromMe !== undefined ? key.fromMe : (data.fromMe !== undefined ? data.fromMe : false);
      messageId = key.id || data.id || "";

      console.log("[WhatsApp Webhook] Extracted message data:", {
        hasRemoteJid: !!remoteJid,
        fromMe,
        hasMessageId: !!messageId
      });
    } catch (extractErr: any) {
      console.error("[WhatsApp Webhook] Error extracting message data:", extractErr);
      return new Response(
        JSON.stringify({ success: true, message: "Failed to extract message data" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Skip outgoing messages (sent by us)
    if (fromMe) {
      console.log("[WhatsApp Webhook] Skipping outgoing message (fromMe=true)");
      return new Response(
        JSON.stringify({ success: true, message: "Outgoing message ignored" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract phone number from JID (format: 5511999999999@s.whatsapp.net)
    let phone = "";
    try {
      phone = remoteJid.split("@")[0].replace(/\D/g, "");
      console.log(`[WhatsApp Webhook] Extracted phone: ${phone} from JID: ${remoteJid}`);
    } catch (phoneErr: any) {
      console.error("[WhatsApp Webhook] Error extracting phone:", phoneErr);
    }

    if (!phone || phone.length < 8) {
      console.log(`[WhatsApp Webhook] No valid phone number found (phone: ${phone})`);
      return new Response(
        JSON.stringify({ success: true, message: "No valid phone number" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract message content with better error handling
    let content = "";
    try {
      const message = data.message || {};

      if (message.conversation) {
        content = message.conversation;
      } else if (message.extendedTextMessage?.text) {
        content = message.extendedTextMessage.text;
      } else if (message.imageMessage) {
        content = message.imageMessage.caption ? `[Imagem] ${message.imageMessage.caption}` : "[Imagem]";
      } else if (message.videoMessage) {
        content = message.videoMessage.caption ? `[Vídeo] ${message.videoMessage.caption}` : "[Vídeo]";
      } else if (message.documentMessage) {
        content = `[Documento] ${message.documentMessage.caption || message.documentMessage.fileName || "Sem nome"}`;
      } else if (message.audioMessage) {
        content = "[Áudio]";
      } else if (message.stickerMessage) {
        content = "[Sticker]";
      } else if (message.contactMessage) {
        content = `[Contato] ${message.contactMessage.displayName || ""}`;
      } else if (message.locationMessage) {
        content = `[Localização] ${message.locationMessage.address || "Localização partilhada"}`;
      } else if (message.protocolMessage) {
        // Ignore protocol messages (like history sync or revoke)
        console.log("[WhatsApp Webhook] Skipping protocol message");
        return new Response(
          JSON.stringify({ success: true, message: "Protocol message ignored" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        console.log("[WhatsApp Webhook] Unknown message type, keys:", Object.keys(message));
        content = "[Mensagem não suportada]";
      }

      console.log(`[WhatsApp Webhook] Message from ${phone}: ${content.substring(0, 100)}${content.length > 100 ? '...' : ''}`);
    } catch (contentErr: any) {
      console.error("[WhatsApp Webhook] Error extracting message content:", contentErr);
      content = "[Erro ao processar mensagem]";
    }

    // Find the WhatsApp instance with fallback to system instance
    let instance = null;
    let instanceId: string | null = null;
    let companyId: string | null = null;

    try {
      if (instanceName) {
        console.log(`[WhatsApp Webhook] Looking for instance: ${instanceName}`);
        const { data: instanceData, error: instanceError } = await supabase
          .from("whatsapp_instances")
          .select("id, company_id")
          .eq("instance_name", instanceName)
          .maybeSingle();

        if (instanceError) {
          console.error("[WhatsApp Webhook] Error finding instance:", instanceError);
        } else if (instanceData) {
          instance = instanceData;
          instanceId = instanceData.id;
          companyId = instanceData.company_id;
          console.log(`[WhatsApp Webhook] ✅ Found instance: ${instanceName} (ID: ${instanceId}, Company: ${companyId})`);
        } else {
          console.log(`[WhatsApp Webhook] Instance not found: ${instanceName}, trying system instance fallback`);
        }
      }

      // Fallback: Try to find system instance (company_id is null)
      // IMPORTANTE: Para mensagens inbound, sempre tentar encontrar a instância do sistema
      if (!instance) {
        console.log("[WhatsApp Webhook] Attempting to find system instance (company_id IS NULL)");
        const { data: systemInstance, error: systemError } = await supabase
          .from("whatsapp_instances")
          .select("id, company_id, status")
          .is("company_id", null)
          .eq("status", "connected") // Apenas instâncias conectadas
          .maybeSingle();

        if (systemError) {
          console.error("[WhatsApp Webhook] Error finding system instance:", systemError);
        } else if (systemInstance) {
          instance = systemInstance;
          instanceId = systemInstance.id;
          companyId = systemInstance.company_id; // Will be null for system instance
          console.log(`[WhatsApp Webhook] ✅ Using system instance fallback (ID: ${instanceId})`);
        } else {
          // Tentar encontrar qualquer instância do sistema (mesmo que não esteja connected)
          console.log("[WhatsApp Webhook] No connected system instance, trying any system instance");
          const { data: anySystemInstance } = await supabase
            .from("whatsapp_instances")
            .select("id, company_id")
            .is("company_id", null)
            .limit(1)
            .maybeSingle();
          
          if (anySystemInstance) {
            instance = anySystemInstance;
            instanceId = anySystemInstance.id;
            companyId = null;
            console.log(`[WhatsApp Webhook] ✅ Using any system instance (ID: ${instanceId})`);
          } else {
            console.warn("[WhatsApp Webhook] ⚠️ No system instance found at all");
          }
        }
      }

      // If still no instance, we'll save with null instance_id but still save the message
      if (!instance) {
        console.warn("[WhatsApp Webhook] ⚠️ No instance found, saving message without instance_id");
      }
    } catch (instanceErr: any) {
      console.error("[WhatsApp Webhook] Error in instance lookup:", instanceErr);
      // Continue anyway - we'll save the message without instance_id
    }

    // Try to find visitor by phone (check variations: exact, +prefix)
    let visitor = null;
    try {
      if (companyId) {
        const { data: visitorData, error: visitorError } = await supabase
          .from("visitors")
          .select("id")
          .eq("company_id", companyId)
          .or(`phone.eq.${phone},phone.eq.+${phone}`)
          .maybeSingle();

        if (visitorError) {
          console.error("[WhatsApp Webhook] Error finding visitor:", visitorError);
        } else if (visitorData) {
          visitor = visitorData;
          console.log(`[WhatsApp Webhook] ✅ Found visitor: ${visitorData.id}`);
        }
      }
    } catch (visitorErr: any) {
      console.error("[WhatsApp Webhook] Error in visitor lookup:", visitorErr);
      // Continue without visitor link
    }

    // Save message to logs (even if no instance found - we'll save it anyway)
    try {
      // IMPORTANTE: Sempre tentar usar a instância do sistema se não houver instanceId
      if (!instanceId) {
        console.log("[WhatsApp Webhook] No instanceId found, trying to find system instance");
        const { data: systemInstance } = await supabase
          .from("whatsapp_instances")
          .select("id")
          .is("company_id", null)
          .limit(1)
          .maybeSingle();
        
        if (systemInstance) {
          instanceId = systemInstance.id;
          console.log(`[WhatsApp Webhook] ✅ Found system instance: ${instanceId}`);
        }
      }

      const messageData: any = {
        phone: phone,
        content: content,
        direction: "inbound", // SEMPRE inbound para mensagens recebidas
        channel: "whatsapp",
        status: "received",
        message_id: messageId || null,
      };

      if (instanceId) {
        messageData.instance_id = instanceId;
      }

      if (companyId) {
        messageData.company_id = companyId;
      }

      if (visitor?.id) {
        messageData.visitor_id = visitor.id;
      }

      console.log("[WhatsApp Webhook] Saving INBOUND message with data:", {
        phone,
        direction: "inbound",
        hasInstanceId: !!instanceId,
        instanceId: instanceId,
        hasCompanyId: !!companyId,
        hasVisitorId: !!visitor?.id,
        contentLength: content.length,
        contentPreview: content.substring(0, 50)
      });

      const { data: insertedData, error: insertError } = await supabase
        .from("message_logs")
        .insert(messageData)
        .select();

      if (insertError) {
        console.error("[WhatsApp Webhook] ❌ Error saving INBOUND message:", insertError);
        console.error("[WhatsApp Webhook] Error details:", JSON.stringify(insertError, null, 2));
        // Don't return 500 - return 200 but log the error
        // This prevents Evolution API from retrying and spamming errors
        return new Response(
          JSON.stringify({ success: false, message: "Failed to save message", error: insertError.message }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log("[WhatsApp Webhook] ✅ INBOUND message saved successfully:", insertedData?.[0]?.id);
    } catch (saveErr: any) {
      console.error("[WhatsApp Webhook] ❌ Exception saving message:", saveErr);
      // Return 200 to prevent retries
      return new Response(
        JSON.stringify({ success: false, message: "Exception saving message", error: saveErr.message }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "Message received" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("[WhatsApp Webhook] ❌ Unhandled error:", error);
    console.error("[WhatsApp Webhook] Error stack:", error.stack);
    console.error("[WhatsApp Webhook] Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
    
    // Return 200 instead of 500 to prevent Evolution API from retrying
    // This prevents error spam in logs
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || "Unknown error",
        details: error.stack ? error.stack.substring(0, 500) : undefined
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
