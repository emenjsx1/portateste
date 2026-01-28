import { supabase } from "@/integrations/supabase/client";

export type NotificationType = 'check_in' | 'check_out' | 'approval_request' | 'visitor_approved' | 'visitor_rejected';

interface NotificationData {
    visitor: {
        id: string;
        full_name: string;
        email?: string | null;
        phone?: string | null;
        company_name?: string | null;
        notes?: string | null;
        qr_code?: string;
    };
    company: {
        id: string;
        name: string;
        phone?: string | null;
        email?: string | null;
        address?: string | null;
        logo_url?: string | null;
    };
    manager?: {
        name: string;
        phone?: string | null;
        email?: string | null;
    };
    departmentName?: string | null;
    feedbackLink?: string;
    approvalLink?: string;
}

interface MessageTemplate {
    id: string;
    name: string;
    subject: string | null;
    content: string;
    channel: 'email' | 'whatsapp';
    type: string | null;
    category: string;
    is_active: boolean;
    company_id: string | null;
}

export const sendAutomatedNotifications = async (type: NotificationType, data: NotificationData) => {
    console.log(`[Notification] Triggering ${type} via Edge Function for visitor ${data.visitor.id}`);

    try {
        let eventType = type;
        // Map legacy types if necessary, though they match mostly
        if (type === 'approval_request') eventType = 'new_visitor'; // If legacy call uses approval_request for new registration

        const { data: responseData, error } = await supabase.functions.invoke('send-visitor-notifications', {
            body: {
                visitor_id: data.visitor.id,
                event_type: eventType,
                company_id: data.company.id
            }
        });

        if (error) {
            console.error('[Notification] Edge Function Error:', error);
            throw error;
        }

        console.log('[Notification] Edge Function Success:', responseData);

    } catch (err) {
        console.error("[Notification] Critical error:", err);
    }
};
