import { useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface UseRealtimeNotificationsOptions {
  companyId: string | null;
  onPlanUpdated?: () => void;
}

export function useRealtimeNotifications({ companyId, onPlanUpdated }: UseRealtimeNotificationsOptions) {
  const { toast } = useToast();

  const handleNotification = useCallback((payload: any) => {
    const notification = payload.new;
    
    // Show toast for new notifications
    toast({
      title: notification.title,
      description: notification.message,
    });

    // If it's a billing notification, trigger plan refresh
    if (notification.type === 'billing' && onPlanUpdated) {
      onPlanUpdated();
    }
  }, [toast, onPlanUpdated]);

  useEffect(() => {
    if (!companyId) return;

    const channel = supabase
      .channel(`notifications-${companyId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `company_id=eq.${companyId}`
        },
        handleNotification
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, handleNotification]);
}
