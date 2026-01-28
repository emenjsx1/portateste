import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import {
  MessageSquare,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  Loader2
} from 'lucide-react';

interface MessageLog {
  id: string;
  phone: string | null;
  content: string;
  direction: string;
  status: string | null;
  channel: string;
  created_at: string;
  error_message?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
}

interface VisitorMessageHistoryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visitor: {
    id: string;
    full_name: string;
    phone: string | null;
  } | null;
  companyId: string;
}

export function VisitorMessageHistory({ open, onOpenChange, visitor, companyId }: VisitorMessageHistoryProps) {
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'inbound' | 'outbound'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'failed'>('all');

  useEffect(() => {
    async function fetchMessages() {
      if (!visitor || !open) {
        setMessages([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      let query = supabase
        .from('message_logs')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (visitor.phone) {
        query = query.or(`visitor_id.eq.${visitor.id},phone.eq.${visitor.phone}`);
      } else {
        query = query.eq('visitor_id', visitor.id);
      }

      const { data, error } = await query;

      if (!error && data) {
        setMessages(data as MessageLog[]);
      }
      setLoading(false);
    }

    fetchMessages();
  }, [visitor, companyId, open]);

  const filteredMessages = messages.filter(msg => {
    if (filter !== 'all' && msg.direction !== filter) return false;
    if (statusFilter !== 'all' && msg.status !== statusFilter) return false;
    return true;
  });

  // Statistics
  const stats = {
    total: messages.length,
    sent: messages.filter(m => m.direction === 'outbound').length,
    received: messages.filter(m => m.direction === 'inbound').length,
    failed: messages.filter(m => m.status === 'failed').length,
    successRate: messages.length > 0
      ? Math.round((messages.filter(m => m.status === 'sent').length / messages.filter(m => m.direction === 'outbound').length) * 100) || 0
      : 0
  };

  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case 'sent':
        return <CheckCircle className="h-3 w-3 text-green-500" />;
      case 'failed':
        return <XCircle className="h-3 w-3 text-red-500" />;
      case 'pending':
        return <Clock className="h-3 w-3 text-yellow-500" />;
      default:
        return <Send className="h-3 w-3 text-muted-foreground" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-green-600" />
            Histórico de Mensagens
            {visitor && (
              <Badge variant="secondary" className="ml-2">{visitor.full_name}</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          <Card className="border-border/50">
            <CardContent className="p-3 text-center">
              <p className="text-xl font-bold">{stats.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </CardContent>
          </Card>
          <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
            <CardContent className="p-3 text-center">
              <p className="text-xl font-bold text-green-600">{stats.sent}</p>
              <p className="text-xs text-green-700">Enviadas</p>
            </CardContent>
          </Card>
          <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/20">
            <CardContent className="p-3 text-center">
              <p className="text-xl font-bold text-blue-600">{stats.received}</p>
              <p className="text-xs text-blue-700">Recebidas</p>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-3 text-center">
              <p className="text-xl font-bold">{stats.successRate}%</p>
              <p className="text-xs text-muted-foreground">Taxa Sucesso</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-3">
          <Select value={filter} onValueChange={(v) => setFilter(v as any)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Direção" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="outbound">Enviadas</SelectItem>
              <SelectItem value="inbound">Recebidas</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="sent">Enviadas</SelectItem>
              <SelectItem value="failed">Falhadas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Messages Timeline */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>Nenhuma mensagem encontrada</p>
          </div>
        ) : (
          <ScrollArea className="h-[350px] pr-4">
            <div className="space-y-3">
              {filteredMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`relative pl-8 pb-3 border-l-2 ${msg.direction === 'outbound' ? 'border-green-300' : 'border-blue-300'
                    }`}
                >
                  {/* Timeline dot */}
                  <div className={`absolute left-[-9px] top-0 h-4 w-4 rounded-full flex items-center justify-center ${msg.direction === 'outbound' ? 'bg-green-500' : 'bg-blue-500'
                    }`}>
                    {msg.direction === 'outbound'
                      ? <ArrowUpRight className="h-2.5 w-2.5 text-white" />
                      : <ArrowDownLeft className="h-2.5 w-2.5 text-white" />
                    }
                  </div>

                  {/* Message content */}
                  <div className="bg-muted/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className="text-xs">
                        {msg.direction === 'outbound' ? 'Enviada' : 'Recebida'}
                      </Badge>
                      {getStatusIcon(msg.status)}
                      <span className="text-xs text-muted-foreground">
                        {new Date(msg.created_at).toLocaleString('pt-PT')}
                      </span>
                    </div>
                    <p className={`text-sm ${msg.content.startsWith('[Imagem]') ||
                        msg.content.startsWith('[Áudio]') ||
                        msg.content.startsWith('[Vídeo]') ||
                        msg.content.startsWith('[Sticker]') ||
                        msg.content.startsWith('[Documento]')
                        ? 'italic text-primary font-medium'
                        : ''
                      }`}>
                      {msg.content}
                    </p>
                    {msg.error_message && (
                      <p className="text-xs text-destructive mt-1">{msg.error_message}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
