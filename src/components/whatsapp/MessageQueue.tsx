import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  Clock, 
  Send, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Trash2,
  Loader2,
  AlertCircle
} from 'lucide-react';

interface QueueItem {
  id: string;
  phone: string;
  message: string;
  status: 'pending' | 'sending' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  max_attempts: number;
  error_message: string | null;
  scheduled_at: string;
  sent_at: string | null;
  created_at: string;
  visitor_id: string | null;
}

interface MessageQueueProps {
  companyId: string;
  instanceId: string;
  instanceName: string;
}

export function MessageQueue({ companyId, instanceId, instanceName }: MessageQueueProps) {
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  // Fetch queue items
  const fetchQueue = async () => {
    const { data, error } = await (supabase as any)
      .from('whatsapp_queue')
      .select('*')
      .eq('company_id', companyId)
      .eq('instance_id', instanceId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setQueueItems(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchQueue();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('whatsapp-queue-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'whatsapp_queue',
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          fetchQueue();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, instanceId]);

  // Process queue
  const processQueue = async () => {
    setProcessing(true);
    try {
      const { error } = await supabase.functions.invoke('whatsapp', {
        body: { 
          action: 'process-queue',
          instance_name: instanceName,
          company_id: companyId,
          instance_id: instanceId
        },
      });

      if (error) throw error;

      toast({ title: 'Fila a ser processada' });
      fetchQueue();
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  // Retry failed message
  const retryMessage = async (id: string) => {
    const { error } = await (supabase as any)
      .from('whatsapp_queue')
      .update({ status: 'pending', attempts: 0, error_message: null })
      .eq('id', id);

    if (!error) {
      fetchQueue();
      toast({ title: 'Mensagem reagendada' });
    }
  };

  // Cancel pending message
  const cancelMessage = async (id: string) => {
    const { error } = await (supabase as any)
      .from('whatsapp_queue')
      .update({ status: 'cancelled' })
      .eq('id', id);

    if (!error) {
      fetchQueue();
      toast({ title: 'Mensagem cancelada' });
    }
  };

  // Delete message from queue
  const deleteMessage = async (id: string) => {
    const { error } = await (supabase as any)
      .from('whatsapp_queue')
      .delete()
      .eq('id', id);

    if (!error) {
      setQueueItems(prev => prev.filter(item => item.id !== id));
      toast({ title: 'Mensagem removida' });
    }
  };

  // Statistics
  const stats = {
    pending: queueItems.filter(i => i.status === 'pending').length,
    sending: queueItems.filter(i => i.status === 'sending').length,
    sent: queueItems.filter(i => i.status === 'sent').length,
    failed: queueItems.filter(i => i.status === 'failed').length,
  };

  const total = queueItems.length;
  const progressValue = total > 0 ? ((stats.sent + stats.failed) / total) * 100 : 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" />Pendente</Badge>;
      case 'sending':
        return <Badge variant="default" className="gap-1 bg-blue-500"><Loader2 className="h-3 w-3 animate-spin" />A enviar</Badge>;
      case 'sent':
        return <Badge variant="default" className="gap-1 bg-green-500"><CheckCircle className="h-3 w-3" />Enviada</Badge>;
      case 'failed':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Falhou</Badge>;
      case 'cancelled':
        return <Badge variant="outline" className="gap-1"><XCircle className="h-3 w-3" />Cancelada</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
          <CardContent className="p-4 text-center">
            <Clock className="h-6 w-6 mx-auto mb-1 text-yellow-600" />
            <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
            <p className="text-xs text-yellow-700">Pendentes</p>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/20">
          <CardContent className="p-4 text-center">
            <Send className="h-6 w-6 mx-auto mb-1 text-blue-600" />
            <p className="text-2xl font-bold text-blue-600">{stats.sending}</p>
            <p className="text-xs text-blue-700">A Enviar</p>
          </CardContent>
        </Card>
        <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
          <CardContent className="p-4 text-center">
            <CheckCircle className="h-6 w-6 mx-auto mb-1 text-green-600" />
            <p className="text-2xl font-bold text-green-600">{stats.sent}</p>
            <p className="text-xs text-green-700">Enviadas</p>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50 dark:bg-red-950/20">
          <CardContent className="p-4 text-center">
            <XCircle className="h-6 w-6 mx-auto mb-1 text-red-600" />
            <p className="text-2xl font-bold text-red-600">{stats.failed}</p>
            <p className="text-xs text-red-700">Falhadas</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress & Actions */}
      {total > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium">Progresso do Envio</p>
              <span className="text-sm text-muted-foreground">{Math.round(progressValue)}%</span>
            </div>
            <Progress value={progressValue} className="h-2" />
            <div className="flex gap-2 mt-4">
              <Button 
                onClick={processQueue} 
                disabled={processing || stats.pending === 0}
                className="bg-green-600 hover:bg-green-700"
              >
                {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Processar Fila ({stats.pending})
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Queue Items */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Fila de Envios
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {queueItems.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Send className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>Nenhuma mensagem na fila</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="divide-y">
                {queueItems.map((item) => (
                  <div key={item.id} className="p-4 hover:bg-muted/50">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {getStatusBadge(item.status)}
                          <span className="text-sm font-medium">{item.phone}</span>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2">{item.message}</p>
                        {item.error_message && (
                          <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                            <AlertCircle className="h-3 w-3" />
                            {item.error_message}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          Tentativas: {item.attempts}/{item.max_attempts} • 
                          Criado: {new Date(item.created_at).toLocaleString('pt-PT')}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        {item.status === 'failed' && (
                          <Button size="icon" variant="ghost" onClick={() => retryMessage(item.id)} title="Reenviar">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        )}
                        {item.status === 'pending' && (
                          <Button size="icon" variant="ghost" onClick={() => cancelMessage(item.id)} title="Cancelar">
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                        {(item.status === 'sent' || item.status === 'cancelled' || item.status === 'failed') && (
                          <Button size="icon" variant="ghost" onClick={() => deleteMessage(item.id)} title="Remover">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
