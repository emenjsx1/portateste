import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotificationRequest {
    visitor_id: string;
    event_type: 'new_visitor' | 'check_in' | 'check_out' | 'approval_request' | 'visitor_approved' | 'visitor_rejected';
    company_id: string;
    rejection_reason?: string;
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const supabaseClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        );

        const { visitor_id, event_type, company_id, rejection_reason }: NotificationRequest = await req.json();

        console.log(`[Notification] Processing ${event_type} for visitor ${visitor_id}`);

        // 1. Fetch visitor details
        const { data: visitor, error: visitorError } = await supabaseClient
            .from('visitors')
            .select('*, departments(name), managers(name, email, phone)')
            .eq('id', visitor_id)
            .single();

        if (visitorError || !visitor) {
            console.error('[Notification] Visitor not found:', visitorError);
            return new Response(JSON.stringify({ error: 'Visitor not found' }), {
                status: 404,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        // 2. Fetch company details
        const { data: company, error: companyError } = await supabaseClient
            .from('companies')
            .select('*')
            .eq('id', company_id)
            .single();

        if (companyError || !company) {
            return new Response(JSON.stringify({ error: 'Company not found' }), { status: 404 });
        }

        // 3. Fetch company owner/admin emails
        // Get admin users from the company
        const ownerEmails: string[] = [];
        
        try {
            // First, get all user IDs with admin role for this company
            const { data: adminRoles } = await supabaseClient
                .from('user_roles')
                .select('user_id')
                .eq('role', 'admin');

            if (adminRoles && adminRoles.length > 0) {
                // Get profiles to filter by company_id
                const adminUserIds = adminRoles.map((r: any) => r.user_id);
                const { data: adminProfiles } = await supabaseClient
                    .from('profiles')
                    .select('id')
                    .in('id', adminUserIds)
                    .eq('company_id', company_id);

                if (adminProfiles && adminProfiles.length > 0) {
                    // Get emails for admin users
                    const companyAdminIds = adminProfiles.map((p: any) => p.id);
                    const { data: adminUsers } = await supabaseClient.auth.admin.listUsers();
                    
                    if (adminUsers?.users) {
                        adminUsers.users.forEach((user: any) => {
                            if (companyAdminIds.includes(user.id) && user.email) {
                                ownerEmails.push(user.email);
                            }
                        });
                    }
                }
            }
        } catch (err) {
            console.error('[Notification] Error fetching admin emails:', err);
        }

        // Fallback to company email if no admin emails found
        if (ownerEmails.length === 0 && company.email) {
            ownerEmails.push(company.email);
            console.log(`[Notification] Using company email as fallback: ${company.email}`);
        }

        console.log(`[Notification] Found ${ownerEmails.length} owner/admin emails for company ${company_id}: ${ownerEmails.join(', ')}`);

        // 4. Determine WhatsApp Instance
        let whatsAppInstance: string | null = null;
        let whatsAppInstanceId: string | null = null;

        // Try company instance first
        const { data: instances } = await supabaseClient
            .from('whatsapp_instances')
            .select('id, instance_name')
            .eq('company_id', company_id)
            .eq('status', 'connected')
            .limit(1);

        if (instances && instances.length > 0) {
            whatsAppInstance = instances[0].instance_name;
            whatsAppInstanceId = instances[0].id;
        } else {
            // Fallback to system instance
            const { data: systemInstances } = await supabaseClient
                .from('whatsapp_instances')
                .select('id, instance_name')
                .is('company_id', null)
                .eq('status', 'connected')
                .limit(1);

            if (systemInstances && systemInstances.length > 0) {
                whatsAppInstance = systemInstances[0].instance_name;
                whatsAppInstanceId = systemInstances[0].id;
            }
        }

        console.log(`[Notification] Using WhatsApp Instance: ${whatsAppInstance || 'None'}`);

        // 5. Fetch Templates
        const { data: allTemplates } = await supabaseClient
            .from('message_templates')
            .select('*')
            .or(`company_id.eq.${company_id},company_id.is.null`)
            .eq('is_active', true);

        // 6. Define Targets based on Event
        // We will construct a list of { recipient, channel, templateType } to process
        // This makes it scalable for many different events

        const targets: Array<{
            role: 'visitor' | 'manager' | 'admin' | 'company';
            channel: 'email' | 'whatsapp';
            templateType: string; // matches 'category' or 'type' in DB
            recipientEmail?: string;
            recipientPhone?: string;
        }> = [];

        // --- MAPPING EVENTS TO RECIPIENTS ---

        if (event_type === 'new_visitor') {
            // 1. Notify Visitor (Pending) - only if visitor has email
            if (visitor.email) {
                targets.push({ role: 'visitor', channel: 'email', templateType: 'new_visitor', recipientEmail: visitor.email });
            }

            // 2. Notify Manager (Approval Request) - ALWAYS send if manager has email (independent of visitor email)
            if (visitor.managers?.email) {
                console.log(`[Notification] Adding manager email notification for ${visitor.managers.email} (visitor email: ${visitor.email || 'none'})`);
                targets.push({ role: 'manager', channel: 'email', templateType: 'approval_request', recipientEmail: visitor.managers.email });
            } else {
                console.log(`[Notification] Manager email not found for visitor ${visitor_id}. Manager: ${visitor.managers?.name || 'none'}`);
            }
            if (visitor.managers?.phone) {
                targets.push({ role: 'manager', channel: 'whatsapp', templateType: 'approval_request', recipientPhone: visitor.managers.phone });
            }

            // 3. Notify Company Owners/Admins (Alert)
            // Send email to all company admins/owners
            ownerEmails.forEach((email) => {
                targets.push({ role: 'admin', channel: 'email', templateType: 'admin_notification', recipientEmail: email });
            });
            // Also send WhatsApp if company phone is available
            if (company.phone) {
                targets.push({ role: 'admin', channel: 'whatsapp', templateType: 'admin_notification', recipientPhone: company.phone });
            }
        }

        else if (event_type === 'visitor_approved') {
            // 1. Notify Visitor (Approved + QR)
            targets.push({ role: 'visitor', channel: 'email', templateType: 'visitor_approved', recipientEmail: visitor.email });
            targets.push({ role: 'visitor', channel: 'whatsapp', templateType: 'visitor_approved', recipientPhone: visitor.phone });
        }

        else if (event_type === 'visitor_rejected') {
            // 1. Notify Visitor (Rejected)
            targets.push({ role: 'visitor', channel: 'email', templateType: 'visitor_rejected', recipientEmail: visitor.email });
        }

        else if (event_type === 'check_in') {
            // 1. Notify Visitor (Welcome/Info)
            targets.push({ role: 'visitor', channel: 'whatsapp', templateType: 'check_in', recipientPhone: visitor.phone });
            // 2. Notify Manager (Arrival)
            targets.push({ role: 'manager', channel: 'whatsapp', templateType: 'check_in_dept', recipientPhone: visitor.managers?.phone });
        }

        else if (event_type === 'check_out') {
            // 1. Notify Visitor (Feedback Link)
            targets.push({ role: 'visitor', channel: 'email', templateType: 'check_out', recipientEmail: visitor.email });
            targets.push({ role: 'visitor', channel: 'whatsapp', templateType: 'check_out', recipientPhone: visitor.phone });
        }

        // --- PROCESSING ---

        const sentNotifications = [];

        // Variable Prep - Links sempre usam portacontrol.com
        // Para desenvolvimento local, pode-se usar APP_URL=http://localhost:3000
        const APP_URL = Deno.env.get('APP_URL') || 'https://portacontrol.com';
        // Use approval_token for unique, single-use approval links
        const approvalToken = visitor.approval_token || visitor_id; // Fallback to id for backwards compatibility
        const approvalLink = `${APP_URL}/approve-visitor/${approvalToken}`;
        const feedbackLink = `${APP_URL}/feedback/${visitor_id}`;

        // Format check-in/check-out times
        const checkInTime = visitor.check_in_at 
            ? new Date(visitor.check_in_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
            : new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
        const checkOutTime = visitor.check_out_at
            ? new Date(visitor.check_out_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
            : '';
        const visitDate = visitor.created_at
            ? new Date(visitor.created_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
            : new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const visitTime = visitor.created_at
            ? new Date(visitor.created_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
            : new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

        const variables: Record<string, string> = {
            '{visitor_name}': visitor.full_name,
            '{company_name}': company.name,
            '{visitor_company}': visitor.company_name || 'Particular',
            '{notes}': visitor.notes || '-',
            '{manager_name}': visitor.managers?.name || '-',
            '{department_name}': visitor.departments?.name || '-',
            '{feedback_link}': feedbackLink,
            '{approval_link}': approvalLink,
            '{qr_code}': visitor.qr_code || '',
            '{rejection_reason}': rejection_reason || 'Não especificado',
            '{checkin_time}': checkInTime,
            '{checkout_time}': checkOutTime,
            '{visit_date}': visitDate,
            '{visit_time}': visitTime,
        };

        for (const target of targets) {
            // Find template
            const template = allTemplates?.find(t =>
                (t.category === target.templateType || t.type === target.templateType) &&
                t.channel === target.channel
            );

            if (!template) {
                console.log(`[Notification] No template found for ${target.templateType} via ${target.channel}`);
                continue;
            }

            // Validate template has content
            if (!template.content || template.content.trim().length === 0) {
                console.log(`[Notification] Template found but content is empty for ${target.templateType} via ${target.channel}`);
                continue;
            }

            const recipient = target.channel === 'email' ? target.recipientEmail : target.recipientPhone;
            if (!recipient) continue;

            // Replace vars
            let content = template.content;
            let subject = template.subject || '';

            Object.entries(variables).forEach(([key, value]) => {
                content = content.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
                subject = subject.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
            });

            // For WhatsApp, normalize line breaks and remove carriage returns
            if (target.channel === 'whatsapp') {
                // First, handle escaped sequences in database strings (\n, \r, etc)
                content = content.replace(/\\r\\n/g, '\n'); // Windows line breaks (escaped)
                content = content.replace(/\\n/g, '\n'); // Unix line breaks (escaped)
                content = content.replace(/\\r/g, '\n'); // Old Mac line breaks (escaped)
                // Then, remove any remaining literal \r characters (carriage returns)
                content = content.replace(/\r/g, '');
                // Finally, ensure consistent line breaks (multiple newlines become double)
                content = content.replace(/\n{3,}/g, '\n\n'); // Max 2 consecutive newlines
            }

            // SEND
            let sendError = null;
            try {
                if (target.channel === 'email') {
                    console.log(`[Notification] Sending Email to ${recipient} via company_id: ${company_id}`);
                    const { error, data: emailResponse } = await supabaseClient.functions.invoke('send-email', {
                        body: {
                            to: recipient,
                            subject: subject,
                            html: content,
                            company_id: company_id
                        }
                    });
                    if (emailResponse?.provider) {
                        console.log(`[Notification] Email sent via ${emailResponse.provider} (company_id: ${company_id})`);
                    }
                    sendError = error;
                }
                else if (target.channel === 'whatsapp' && whatsAppInstance) {
                    // console.log(`[Notification] Sending WA to ${recipient}`);
                    const { error } = await supabaseClient.functions.invoke('whatsapp', {
                        body: {
                            action: 'send-message',
                            instance_name: whatsAppInstance,
                            phone: recipient,
                            message: content
                        }
                    });
                    sendError = error;
                }

                // Log (only if content exists and is not empty)
                if (content && content.trim().length > 0) {
                    try {
                        await supabaseClient.from('message_logs').insert({
                            company_id: company_id,
                            visitor_id: visitor_id,
                            instance_id: target.channel === 'whatsapp' ? whatsAppInstanceId : null,
                            phone: target.channel === 'whatsapp' ? recipient : null,
                            content: target.channel === 'whatsapp' 
                                ? content 
                                : (subject ? `Subject: ${subject}\n\n${content.substring(0, 500)}` : content.substring(0, 500)),
                            channel: target.channel,
                            direction: 'outbound',
                            status: sendError ? 'failed' : 'sent',
                        });
                    } catch (logError) {
                        console.error('[Notification] Failed to log message:', logError);
                        // Continue even if logging fails
                    }
                }

                if (!sendError) {
                    sentNotifications.push({ to: recipient, channel: target.channel, type: target.templateType });
                }

            } catch (err) {
                console.error(`[Notification] Send failed:`, err);
            }
        }

        // Global Owner Alert for Check-in (Hardcoded/Legacy support)
        if (event_type === 'check_in' || event_type === 'new_visitor') {
            // Maybe legacy email to owner? left out for now in favor of template system
        }

        return new Response(
            JSON.stringify({
                success: true,
                event_type,
                notifications_sent: sentNotifications.length,
                details: sentNotifications
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('[Notification] Critical error:', error);
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
        );
    }
});
