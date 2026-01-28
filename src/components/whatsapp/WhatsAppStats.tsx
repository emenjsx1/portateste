import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { 
  MessageSquare, 
  CheckCircle, 
  XCircle, 
  Clock,
  TrendingUp
} from 'lucide-react';

interface WhatsAppStatsProps {
  companyId: string;
}

export function WhatsAppStats({ companyId }: WhatsAppStatsProps) {
  const [stats, setStats] = useState({
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
    successRate: 0,
    queuePending: 0,
  });

  useEffect(() => {
    async function fetchStats() {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).toISOString();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      // Fetch message counts
      const [todayRes, weekRes, monthRes, queueRes] = await Promise.all([
        supabase
          .from('message_logs')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('channel', 'whatsapp')
          .gte('created_at', startOfDay),
        supabase
          .from('message_logs')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('channel', 'whatsapp')
          .gte('created_at', startOfWeek),
        supabase
          .from('message_logs')
          .select('id, status')
          .eq('company_id', companyId)
          .eq('channel', 'whatsapp')
          .gte('created_at', startOfMonth),
        (supabase as any)
          .from('whatsapp_queue')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('status', 'pending'),
      ]);

      // Calculate success rate
      const monthMessages = monthRes.data || [];
      const sentCount = monthMessages.filter((m: any) => m.status === 'sent').length;
      const totalOutbound = monthMessages.length;
      const successRate = totalOutbound > 0 ? Math.round((sentCount / totalOutbound) * 100) : 100;

      setStats({
        today: todayRes.count || 0,
        thisWeek: weekRes.count || 0,
        thisMonth: totalOutbound,
        successRate,
        queuePending: queueRes.count || 0,
      });
    }

    fetchStats();
  }, [companyId]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-green-600">{stats.today}</p>
              <p className="text-xs text-green-700">Hoje</p>
            </div>
            <MessageSquare className="h-8 w-8 text-green-500/50" />
          </div>
        </CardContent>
      </Card>
      
      <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-blue-600">{stats.thisWeek}</p>
              <p className="text-xs text-blue-700">Esta Semana</p>
            </div>
            <TrendingUp className="h-8 w-8 text-blue-500/50" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-purple-200 bg-purple-50 dark:bg-purple-950/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-purple-600">{stats.thisMonth}</p>
              <p className="text-xs text-purple-700">Este Mês</p>
            </div>
            <MessageSquare className="h-8 w-8 text-purple-500/50" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-emerald-600">{stats.successRate}%</p>
              <p className="text-xs text-emerald-700">Taxa Sucesso</p>
            </div>
            <CheckCircle className="h-8 w-8 text-emerald-500/50" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-yellow-600">{stats.queuePending}</p>
              <p className="text-xs text-yellow-700">Na Fila</p>
            </div>
            <Clock className="h-8 w-8 text-yellow-500/50" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
