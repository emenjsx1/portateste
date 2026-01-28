import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MessageSquare, Building2, Phone, Wifi, WifiOff, Signal, Calendar, RefreshCw, QrCode, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface WhatsAppInstance {
  id: string;
  instance_name: string;
  phone_number: string | null;
  status: string | null;
  company_id: string;
  created_at: string;
  company?: {
    name: string;
    website: string | null;
  };
}

interface WhatsAppInstanceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  instance: WhatsAppInstance | null;
  onRefreshStatus?: (id: string) => void;
  onDisconnect?: (id: string) => void;
  onReset?: (id: string) => void;
}

export function WhatsAppInstanceModal({
  open,
  onOpenChange,
  instance,
  onRefreshStatus,
  onDisconnect,
  onReset
}: WhatsAppInstanceModalProps) {
  const { toast } = useToast();
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [fetchingQr, setFetchingQr] = useState(false);

  useEffect(() => {
    if (open && instance && instance.status !== 'connected') {
      fetchQRCode();
    } else {
      setQrCode(null);
    }
  }, [open, instance?.id, instance?.status]);

  const fetchQRCode = async () => {
    if (!instance) return;
    setFetchingQr(true);
    setQrCode(null);
    try {
      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: {
          action: 'get-qr',
          instance_name: instance.instance_name
        }
      });

      if (error) throw error;

      if (data?.base64) {
        setQrCode(data.base64);
      } else if (data?.code) {
        // Fallback for different API response formats
        setQrCode(data.code);
      }
    } catch (error: any) {
      console.error('Error fetching QR code:', error);
      toast({
        title: 'Erro ao carregar QR Code',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setFetchingQr(false);
    }
  };

  if (!instance) return null;

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case 'connected':
        return <Badge className="bg-success text-success-foreground"><Wifi className="h-3 w-3 mr-1" />Conectado</Badge>;
      case 'qr_ready':
      case 'connecting':
        return <Badge variant="outline" className="text-warning border-warning"><Signal className="h-3 w-3 mr-1 animate-pulse" />Aguardando Scan</Badge>;
      default:
        return <Badge variant="secondary"><WifiOff className="h-3 w-3 mr-1" />Desconectado</Badge>;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-success/10 flex items-center justify-center">
              <MessageSquare className="h-6 w-6 text-success" />
            </div>
            <div>
              <span className="block">{instance.instance_name}</span>
              <span className="text-sm font-normal text-muted-foreground">
                Instância WhatsApp
              </span>
            </div>
          </DialogTitle>
          <DialogDescription>
            Gerencie a conexão e visualize detalhes da instância WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* QR Code Section */}
          {instance.status !== 'connected' && (
            <div className="bg-muted/30 rounded-2xl p-6 flex flex-col items-center justify-center border-2 border-dashed border-muted relative overflow-hidden">
              {fetchingQr ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 text-primary animate-spin" />
                  <p className="text-sm text-muted-foreground">Gerando QR Code...</p>
                </div>
              ) : qrCode ? (
                <div className="space-y-4 flex flex-col items-center w-full">
                  <div className="bg-white p-4 rounded-xl shadow-lg border-4 border-white">
                    <img src={qrCode} alt="WhatsApp QR Code" className="w-64 h-64" />
                  </div>
                  <div className="text-center space-y-2 px-4">
                    <p className="font-bold text-sm">Escaneie o código para conectar</p>
                    <p className="text-xs text-muted-foreground">
                      Abra o WhatsApp no seu telemóvel &gt; Definições &gt; Dispositivos Associados &gt; Associar um dispositivo.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchQRCode}
                      className="mt-2 text-xs h-8"
                    >
                      <RefreshCw className="h-3 w-3 mr-2" />
                      Novo QR Code
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="py-12 flex flex-col items-center gap-3 text-center px-6">
                  <QrCode className="h-10 w-10 text-muted-foreground opacity-20" />
                  <p className="text-sm text-muted-foreground">Não foi possível carregar o QR Code automaticamente.</p>
                  <Button variant="outline" size="sm" onClick={fetchQRCode}>
                    Tentar Novamente
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Status */}
          <div className="flex items-center justify-between">
            {getStatusBadge(instance.status)}
            {instance.phone_number && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>{instance.phone_number}</span>
              </div>
            )}
          </div>

          <Separator />

          {/* Empresa */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground uppercase">Empresa</h4>
            <div className="flex items-center gap-3 bg-muted/50 rounded-lg p-4">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">
                  {instance.company_id ? (instance.company?.name || 'Empresa desconhecida') : 'Controlo do Sistema PortalControl'}
                </p>
                {instance.company?.website && (
                  <p className="text-sm text-muted-foreground">{instance.company.website}</p>
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Informações da Instância */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground uppercase">Detalhes</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-xs text-muted-foreground mb-1">ID da Instância</p>
                <p className="text-sm font-mono truncate">{instance.id.substring(0, 8)}...</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-xs text-muted-foreground mb-1">Status Atual</p>
                <p className="text-sm capitalize">{instance.status || 'disconnected'}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Data de Criação */}
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Criada em {format(new Date(instance.created_at), 'dd/MM/yyyy HH:mm')}</span>
          </div>

          {/* Ações */}
          <div className="flex gap-2">
            {onRefreshStatus && (
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => onRefreshStatus(instance.id)}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Atualizar Status
              </Button>
            )}
            {instance.status === 'connected' && onDisconnect && (
              <Button
                variant="destructive"
                className="flex-1"
                onClick={() => onDisconnect(instance.id)}
              >
                <WifiOff className="h-4 w-4 mr-2" />
                Desconectar
              </Button>
            )}
            {onReset && (
              <Button
                variant="outline"
                className="flex-1 text-warning hover:text-warning border-warning/20 hover:bg-warning/10"
                onClick={() => onReset(instance.id)}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Reiniciar
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
