import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Max-Age": "86400",
};

interface WhatsAppRequest {
    content: string;
    audience: 'all' | 'specific_user';
    specific_phone?: string;
}

interface EvolutionConfig {
    instanceName?: string;
    instance_name?: string;
    apiKey?: string;
    api_key?: string;
    baseUrl?: string;
    base_url?: string;
}

serve(async (req: Request) => {
    // Handle CORS preflight requests
    if (req.method === "OPTIONS") {
        return new Response(null, {
            status: 200,
            headers: corsHeaders
        });
    }

    try {
        const body: WhatsAppRequest = await req.json();
        const { content, audience, specific_phone } = body;

        if (!content) {
            throw new Error("Conteúdo da mensagem é obrigatório");
        }

        // 1. Fetch Recipients
        let recipients: string[] = [];

        if (audience === 'specific_user') {
            if (!specific_phone) throw new Error("Número de telefone é obrigatório");
            recipients = [specific_phone];
        } else if (audience === 'all') {
            const { data: companies, error: companyError } = await supabase
                .from('companies')
                .select('phone');

            if (companyError) throw companyError;
            recipients = companies?.map((c: { phone: string }) => c.phone).filter((p: string) => p && p.length > 8) || [];
        }

        if (recipients.length === 0) {
            return new Response(JSON.stringify({ message: "Nenhum destinatário encontrado." }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }

        // 2. Fetch Evolution API Config
        let instanceName = 'SystemInstance';
        let apiKey = '';
        let baseUrl = '';

        // Try system_integrations first (newer structure used in Settings)
        const { data: integData } = await supabase
            .from('system_integrations')
            .select('config')
            .eq('service_name', 'evolution_api')
            .maybeSingle();

        if (integData?.config) {
            const config = integData.config as EvolutionConfig;
            instanceName = config.instanceName || config.instance_name || instanceName;
            apiKey = config.apiKey || config.api_key || '';
            baseUrl = config.baseUrl || config.base_url || '';
        }

        // If still missing, try system_settings (backup/legacy)
        if (!apiKey || !baseUrl) {
            const { data: globalConfig } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'whatsapp_config')
                .maybeSingle();

            if (globalConfig?.value) {
                const config = globalConfig.value as EvolutionConfig;
                instanceName = config.instanceName || config.instance_name || instanceName;
                apiKey = config.apiKey || config.api_key || '';
                baseUrl = config.baseUrl || config.base_url || '';
            }
        }

        // 2b. Fetch System Instance Name and ID from whatsapp_instances table (ROBUST)
        const { data: systemInstanceData } = await supabase
            .from('whatsapp_instances')
            .select('id, instance_name')
            .is('company_id', null)
            .maybeSingle();

        let systemInstanceId: string | null = null;
        if (systemInstanceData?.instance_name) {
            instanceName = systemInstanceData.instance_name;
            systemInstanceId = systemInstanceData.id;
            console.log(`[Send Bulk WhatsApp] ✅ Using system instance from database: ${instanceName} (ID: ${systemInstanceId})`);
        } else {
            console.warn(`[Send Bulk WhatsApp] ⚠️ No system instance found in database, using config instance: ${instanceName}`);
        }

        if (!apiKey || !baseUrl) {
            throw new Error("Configuração do WhatsApp (Evolution API) não encontrada ou incompleta.");
        }

        baseUrl = baseUrl.replace(/\/$/, '');
        const results = [];

        // 3. Send Loop
        for (const phone of recipients) {
            try {
                let formattedPhone = phone.replace(/\D/g, '');

                // Auto-fix for Mozambique numbers
                if (formattedPhone.length === 9 && (formattedPhone.startsWith('8') || formattedPhone.startsWith('9'))) {
                    formattedPhone = '258' + formattedPhone;
                }

                const url = `${baseUrl}/message/sendText/${instanceName}`;

                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': apiKey
                    },
                    body: JSON.stringify({
                        number: formattedPhone,
                        options: {
                            delay: 1200,
                            presence: "composing",
                            linkPreview: false
                        },
                        textMessage: {
                            text: content
                        }
                    })
                });

                const data = await res.json();

                if (!res.ok) {
                    console.error(`[Send Bulk WhatsApp] ❌ Error for ${phone}:`, data);
                    results.push({ phone, error: data, status: res.status });
                } else {
                    // Correctly handle the response from Evolution API (usually data.key.id or data.message[0].key.id depending on version)
                    const msgId = data.key?.id || (Array.isArray(data) ? data[0]?.key?.id : data.message?.key?.id);
                    console.log(`[Send Bulk WhatsApp] ✅ Message sent to ${phone}, message ID: ${msgId}`);
                    
                    // Save message to message_logs if we have system instance ID
                    if (systemInstanceId) {
                        try {
                            await supabase.from('message_logs').insert({
                                phone: formattedPhone,
                                content: content,
                                direction: 'outbound',
                                channel: 'whatsapp',
                                status: 'sent',
                                instance_id: systemInstanceId,
                                message_id: msgId || null,
                                company_id: null // System messages don't have company_id
                            });
                            console.log(`[Send Bulk WhatsApp] ✅ Message logged for ${phone}`);
                        } catch (logError: any) {
                            console.error(`[Send Bulk WhatsApp] ⚠️ Error logging message for ${phone}:`, logError);
                            // Don't fail the whole operation if logging fails
                        }
                    } else {
                        console.warn(`[Send Bulk WhatsApp] ⚠️ Cannot log message for ${phone} - no system instance ID`);
                    }
                    
                    results.push({ phone, id: msgId, status: 'sent' });
                }

            } catch (err: any) {
                console.error(`WhatsApp Fetch Error for ${phone}:`, err);
                results.push({ phone, error: err.message, status: 'failed' });
            }
        }

        return new Response(JSON.stringify({ success: true, count: recipients.length, results }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
        });

    } catch (error: any) {
        return new Response(JSON.stringify({ error: error.message }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
});
