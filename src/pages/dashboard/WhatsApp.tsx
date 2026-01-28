import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { PlanUpgradeModal } from '@/components/modals/PlanUpgradeModal';
import { MessageQueue } from '@/components/whatsapp/MessageQueue';
import { VisitorMessageHistory } from '@/components/whatsapp/VisitorMessageHistory';
import { WhatsAppStats } from '@/components/whatsapp/WhatsAppStats';
import {
  MessageSquare,
  Plus,
  Trash2,
  RefreshCw,
  QrCode,
  Phone,
  CheckCircle,
  XCircle,
  Loader2,
  Send,
  Users,
  Search,
  Lock,
  Clock,
  History
} from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTranslation } from 'react-i18next';

interface WhatsAppInstance {
  id: string;
  instance_name: string;
  phone_number: string | null;
  status: string | null;
  qr_code: string | null;
  created_at: string | null;
}

interface ChatMessage {
  id: string;
  phone: string | null;
  content: string;
  direction: 'outbound' | 'inbound';
  created_at: string;
}

interface Visitor {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  status: string | null;
}

export default function WhatsApp() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { canUseWhatsapp, isBlocked, loading: planLoading } = usePlanLimits();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<WhatsAppInstance | null>(null);
  const [selectedVisitor, setSelectedVisitor] = useState<Visitor | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [visitorSearch, setVisitorSearch] = useState('');
  const [sendToFilter, setSendToFilter] = useState('single');
  const [activeTab, setActiveTab] = useState('chat');
  const [historyVisitor, setHistoryVisitor] = useState<Visitor | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Check if user can use WhatsApp
  useEffect(() => {
    if (!planLoading && !canUseWhatsapp && !isBlocked) {
      setShowUpgradeModal(true);
    }
  }, [canUseWhatsapp, isBlocked, planLoading]);

  useEffect(() => {
    async function fetchData() {
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();
      if (profile?.company_id) {
        setCompanyId(profile.company_id);

        const [instancesRes, visitorsRes] = await Promise.all([
          supabase
            .from('whatsapp_instances')
            .select('id, instance_name, phone_number, status, qr_code, created_at')
            .eq('company_id', profile.company_id)
            .order('created_at', { ascending: false }),
          supabase
            .from('visitors')
            .select('id, full_name, phone, email, status')
            .eq('company_id', profile.company_id)
            .order('created_at', { ascending: false }),
        ]);

        setInstances(instancesRes.data || []);
        setVisitors(visitorsRes.data || []);
      }
      setLoading(false);
    }
    fetchData();
  }, [user]);

  // Auto-atualiza o estado enquanto estiver "connecting"
  useEffect(() => {
    if (!companyId) return;
    const hasConnecting = instances.some((i) => i.status === 'connecting');
    if (!hasConnecting) return;

    let cancelled = false;
    const errorCounts = new Map<string, number>(); // Track errors per instance

    const tick = async () => {
      const connectingInstances = instances.filter((i) => i.status === 'connecting' && i.instance_name);

      for (const instance of connectingInstances) {
        // Skip if this instance has failed too many times
        const errorCount = errorCounts.get(instance.id) || 0;
        if (errorCount >= 3) {
          console.log(`Skipping instance ${instance.instance_name} - too many errors`);
          // Mark as disconnected after 3 failures
          await supabase
            .from('whatsapp_instances')
            .update({ status: 'disconnected', qr_code: null })
            .eq('id', instance.id);

          setInstances((prev) =>
            prev.map((i) => (i.id === instance.id ? { ...i, status: 'disconnected', qr_code: null } : i))
          );
          continue;
        }

        try {
          const { data, error } = await supabase.functions.invoke('whatsapp', {
            body: { action: 'check-status', instance_name: instance.instance_name },
          });

          if (cancelled) break;

          if (error) {
            console.error('Error checking status:', error);
            // Increment error count
            errorCounts.set(instance.id, errorCount + 1);
            continue;
          }

          // Reset error count on success
          errorCounts.set(instance.id, 0);

          const state = data?.instance?.state ?? data?.state;
          const newStatus = state === 'open' ? 'connected' : 'connecting';
          const phoneNumber = data?.phoneConnected || data?.instance?.phoneConnected || null;

          if (newStatus === 'connected') {
            await supabase
              .from('whatsapp_instances')
              .update({ status: 'connected', phone_number: phoneNumber, qr_code: null })
              .eq('id', instance.id);

            setInstances((prev) =>
              prev.map((i) => (i.id === instance.id ? { ...i, status: 'connected', phone_number: phoneNumber, qr_code: null } : i))
            );
          }
        } catch (e) {
          console.error('Exception in status check:', e);
          // Increment error count
          errorCounts.set(instance.id, errorCount + 1);
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 6000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [companyId, instances]);

  const createInstance = async () => {
    if (!companyId) {
      toast({ title: t('common.error'), description: 'Company ID not found', variant: 'destructive' });
      return;
    }

    // Auto-generate a unique instance name
    const timestamp = Date.now();
    const random = Math.floor(1000 + Math.random() * 9000);
    const desiredName = `whatsapp-${timestamp}-${random}`;

    setConnecting('new');

    try {
      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'create-instance', instance_name: desiredName, company_id: companyId },
      });

      if (error) {
        const status = (error as any)?.context?.status;
        const rawBody = (error as any)?.context?.body;
        let parsed: any = undefined;

        try {
          parsed = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
        } catch {
          parsed = undefined;
        }

        throw error;
      }

      const qrCode = data?.qrcode?.base64 || data?.base64 || null;

      // The Edge Function should have created/updated the instance in the database
      // Let's try to fetch it, but if it doesn't exist, we'll create it ourselves
      let dbInstance: WhatsAppInstance | null = null;

      const { data: fetchedInstance, error: fetchError } = await supabase
        .from('whatsapp_instances')
        .select('id, instance_name, phone_number, status, qr_code, created_at')
        .eq('company_id', companyId)
        .eq('instance_name', desiredName)
        .maybeSingle();

      if (fetchedInstance) {
        dbInstance = fetchedInstance as WhatsAppInstance;
      } else {
        // Edge Function didn't create it, so we create it now
        console.log('Instance not found in DB, creating it now...');
        const { data: createdInstance, error: createError } = await supabase
          .from('whatsapp_instances')
          .insert({
            company_id: companyId,
            instance_name: desiredName,
            status: qrCode ? 'connecting' : 'qr_ready',
            qr_code: qrCode,
          })
          .select('id, instance_name, phone_number, status, qr_code, created_at')
          .single();

        if (createError) {
          console.error('Error creating instance in DB:', createError);
          throw createError;
        }

        dbInstance = createdInstance as WhatsAppInstance;
      }

      setInstances((prev) => [dbInstance!, ...prev.filter(i => i.instance_name !== desiredName)]);
      setIsDialogOpen(false);

      toast({
        title: qrCode ? t('whatsapp.qrCodeGenerated') : t('whatsapp.instanceCreated'),
        description: qrCode ? t('whatsapp.scanWithWhatsapp') : t('whatsapp.clickToConnect'),
      });
    } catch (error: any) {
      console.error('Error creating instance:', error);
      let errorMessage = error.message || t('whatsapp.errorCreating');

      // Try to parse more detailed error from context if available
      if (error.context?.body) {
        try {
          const body = typeof error.context.body === 'string' ? JSON.parse(error.context.body) : error.context.body;
          if (body.error) errorMessage = body.error;
        } catch (e) {
          console.error('Could not parse error body', e);
        }
      }

      if (errorMessage === 'WhatsApp service not configured') {
        errorMessage = t('whatsapp.serviceNotConfigured');
      }

      toast({
        title: t('whatsapp.instanceError'),
        description: errorMessage,
        variant: 'destructive'
      });
    } finally {
      setConnecting(null);
    }
  };

  const connectInstance = async (instance: WhatsAppInstance) => {
    setConnecting(instance.id);

    try {
      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'get-qr', instance_name: instance.instance_name }
      });

      if (error) throw error;

      const qrCode = data?.base64 || data?.qrcode?.base64 || null;

      await supabase.from('whatsapp_instances').update({
        qr_code: qrCode,
        status: 'connecting'
      }).eq('id', instance.id);

      setInstances(prev => prev.map(i =>
        i.id === instance.id ? { ...i, qr_code: qrCode, status: 'connecting' } : i
      ));

      toast({ title: t('whatsapp.qrCodeGenerated'), description: t('whatsapp.scanWithWhatsapp') });
    } catch (error: any) {
      console.error('Error connecting:', error);
      toast({ title: t('common.error'), description: error.message || t('whatsapp.errorConnecting'), variant: 'destructive' });
    } finally {
      setConnecting(null);
    }
  };

  const checkStatus = async (instance: WhatsAppInstance) => {
    try {
      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'check-status', instance_name: instance.instance_name }
      });

      if (error) throw error;

      const state = data?.instance?.state ?? data?.state;
      const newStatus = state === 'open' ? 'connected' : 'disconnected';
      const phoneNumber = data?.phoneConnected || data?.instance?.phoneConnected || null;

      await supabase.from('whatsapp_instances').update({
        status: newStatus,
        phone_number: phoneNumber,
        qr_code: newStatus === 'connected' ? null : instance.qr_code
      }).eq('id', instance.id);

      setInstances(prev => prev.map(i =>
        i.id === instance.id ? { ...i, status: newStatus, phone_number: phoneNumber } : i
      ));

      toast({ title: t('whatsapp.statusUpdated') });
    } catch (error: any) {
      toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    }
  };

  const disconnectInstance = async (instance: WhatsAppInstance) => {
    setConnecting(instance.id);

    try {
      const { error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'logout-instance', instance_name: instance.instance_name }
      });

      if (error) throw error;

      await supabase.from('whatsapp_instances').update({
        status: 'disconnected',
        phone_number: null,
        qr_code: null
      }).eq('id', instance.id);

      setInstances(prev => prev.map(i =>
        i.id === instance.id ? { ...i, status: 'disconnected', phone_number: null, qr_code: null } : i
      ));

      toast({ title: t('whatsapp.disconnected'), description: t('whatsapp.disconnectedMsg') });
    } catch (error: any) {
      console.error('Error disconnecting:', error);
      toast({ title: t('common.error'), description: error.message || t('whatsapp.errorDisconnecting'), variant: 'destructive' });
    } finally {
      setConnecting(null);
    }
  };

  const deleteInstance = async (id: string) => {
    const { error } = await supabase.from('whatsapp_instances').delete().eq('id', id);
    if (!error) {
      setInstances(prev => prev.filter(i => i.id !== id));
      if (selectedInstance?.id === id) setSelectedInstance(null);
      toast({ title: t('whatsapp.instanceRemoved') });
    }
  };

  // Load chat history when selecting a visitor
  useEffect(() => {
    async function loadMessages() {
      if (!companyId || !selectedVisitor) {
        setChatMessages([]);
        return;
      }

      let query = supabase
        .from('message_logs')
        .select('id, phone, content, direction, created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: true });

      if (selectedVisitor.phone) {
        query = query.or(`visitor_id.eq.${selectedVisitor.id},phone.eq.${selectedVisitor.phone}`);
      } else {
        query = query.eq('visitor_id', selectedVisitor.id);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error loading messages:', error);
        setChatMessages([]);
      } else {
        setChatMessages((data as ChatMessage[]) || []);
      }
    }
    loadMessages();
  }, [companyId, selectedVisitor]);

  // Real-time subscription for incoming messages
  useEffect(() => {
    if (!companyId || !selectedVisitor?.phone) return;

    const channel = supabase
      .channel('incoming-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'message_logs',
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          const newMessage = payload.new as any;
          // Check if message is for the selected visitor
          if (
            newMessage.phone === selectedVisitor.phone ||
            newMessage.visitor_id === selectedVisitor.id
          ) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: newMessage.id,
                phone: newMessage.phone,
                content: newMessage.content,
                direction: newMessage.direction as 'outbound' | 'inbound',
                created_at: newMessage.created_at,
              },
            ]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, selectedVisitor]);

  // Scroll to end when messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const sendMessage = async () => {
    if (!selectedInstance || !selectedVisitor?.phone || !newMessage.trim()) {
      toast({ title: t('common.error'), description: t('whatsapp.selectVisitor'), variant: 'destructive' });
      return;
    }

    if (selectedInstance.status !== 'connected') {
      toast({ title: t('common.error'), description: t('whatsapp.instanceNotConnected'), variant: 'destructive' });
      return;
    }

    setSendingMessage(true);

    try {
      if (!companyId) {
        toast({ title: t('common.error'), description: 'Company ID não encontrado', variant: 'destructive' });
        return;
      }

      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: {
          action: 'send-message',
          instance_name: selectedInstance.instance_name,
          phone: selectedVisitor.phone,
          message: newMessage,
          company_id: companyId,
          instance_id: selectedInstance.id,
          visitor_id: selectedVisitor.id
        },
      });

      if (error) {
        console.error('[WhatsApp] Send message error:', error);
        const errorMessage = error.message || (error as any)?.context?.body || 'Erro ao enviar mensagem';
        throw new Error(errorMessage);
      }

      const logEntry = {
        company_id: companyId!,
        instance_id: selectedInstance.id,
        visitor_id: selectedVisitor.id,
        phone: selectedVisitor.phone,
        content: newMessage,
        direction: 'outbound' as const,
        channel: 'whatsapp',
        status: 'sent',
      };

      await supabase.from('message_logs').insert([logEntry]);

      setChatMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          phone: selectedVisitor.phone,
          content: newMessage,
          direction: 'outbound',
          created_at: new Date().toISOString(),
        },
      ]);

      setNewMessage('');
      toast({ title: t('whatsapp.messageSent') });
    } catch (error: any) {
      toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    } finally {
      setSendingMessage(false);
    }
  };

  const sendBulkMessage = async () => {
    if (!selectedInstance || !newMessage.trim() || !companyId) {
      toast({ title: t('common.error'), description: t('whatsapp.writeMessage'), variant: 'destructive' });
      return;
    }

    const recipients = visitors.filter(v => {
      if (!v.phone) return false;
      if (sendToFilter === 'pending') return v.status === 'pending';
      if (sendToFilter === 'checked_in') return v.status === 'checked_in';
      return true;
    });

    if (recipients.length === 0) {
      toast({ title: t('common.error'), description: t('campaigns.noRecipients'), variant: 'destructive' });
      return;
    }

    setSendingMessage(true);

    try {
      // Add to queue instead of sending directly
      const { error } = await supabase.functions.invoke('whatsapp', {
        body: {
          action: 'add-to-queue',
          instance_name: selectedInstance.instance_name,
          company_id: companyId,
          instance_id: selectedInstance.id,
          phones: recipients.map(v => v.phone),
          message: newMessage
        }
      });

      if (error) throw error;

      setNewMessage('');
      toast({
        title: t('whatsapp.queueAdded'),
        description: t('whatsapp.queueCount', { count: recipients.length })
      });

      // Switch to queue tab
      setActiveTab('queue');
    } catch (error: any) {
      toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    } finally {
      setSendingMessage(false);
    }
  };

  const filteredVisitors = visitors.filter(v =>
    v.phone && v.full_name.toLowerCase().includes(visitorSearch.toLowerCase())
  );

  const getStatusBadge = (status: string | null) => {
    if (status === 'connected') return <span className="flex items-center gap-1 text-sm text-green-600"><CheckCircle className="h-4 w-4" />{t('whatsapp.status.connected')}</span>;
    if (status === 'connecting') return <span className="flex items-center gap-1 text-sm text-yellow-600"><Loader2 className="h-4 w-4 animate-spin" />{t('whatsapp.status.connecting')}</span>;
    return <span className="flex items-center gap-1 text-sm text-destructive"><XCircle className="h-4 w-4" />{t('whatsapp.status.disconnected')}</span>;
  };

  if (loading || planLoading) {
    return <div className="space-y-6"><div className="h-8 w-48 bg-muted animate-pulse rounded" /></div>;
  }

  // Show blocked state if no WhatsApp access
  if (!canUseWhatsapp) {
    return (
      <div className="space-y-6">
        <PlanUpgradeModal
          open={showUpgradeModal}
          onOpenChange={setShowUpgradeModal}
        />
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <Lock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-bold mb-2">{t('whatsapp.title')}</h2>
            <p className="text-muted-foreground mb-4">
              {t('common.planFeatureNotAvailable')}
            </p>
            <Button onClick={() => setShowUpgradeModal(true)}>
              {t('common.upgrade')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PlanUpgradeModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
      />

      <VisitorMessageHistory
        open={showHistory}
        onOpenChange={setShowHistory}
        visitor={historyVisitor}
        companyId={companyId || ''}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-green-600" />
            {t('whatsapp.title')}
          </h1>
          <p className="text-muted-foreground">{t('whatsapp.subtitle')}</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button
              className="bg-green-600 hover:bg-green-700"
              disabled={instances.length > 0}
            >
              <Plus className="mr-2 h-4 w-4" />{t('whatsapp.newInstance')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('whatsapp.createInstance')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t('whatsapp.autoGenerateMessage') || 'O sistema irá gerar automaticamente um nome único para sua instância WhatsApp.'}
              </p>
              <Button
                onClick={createInstance}
                className="w-full bg-green-600 hover:bg-green-700"
                disabled={connecting === 'new'}
              >
                {connecting === 'new' ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('whatsapp.creating')}</>
                ) : (
                  <><QrCode className="mr-2 h-4 w-4" />{t('whatsapp.createAndGenerate')}</>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      {companyId && <WhatsAppStats companyId={companyId} />}

      {/* Instances Grid */}
      {instances.length === 0 ? (
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <MessageSquare className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-medium mb-2">{t('whatsapp.noInstances')}</h3>
            <p className="text-muted-foreground mb-4">{t('whatsapp.connectToStart')}</p>
            <Button onClick={() => setIsDialogOpen(true)} className="bg-green-600 hover:bg-green-700">
              <Plus className="mr-2 h-4 w-4" />{t('whatsapp.createFirst')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Instances List */}
          <div className="space-y-4">
            <h3 className="font-semibold">{t('whatsapp.instancesTitle')}</h3>
            {instances.map(instance => (
              <Card
                key={instance.id}
                className={`cursor-pointer transition-all ${selectedInstance?.id === instance.id ? 'ring-2 ring-green-500' : 'hover:border-green-300'}`}
                onClick={() => setSelectedInstance(instance)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${instance.status === 'connected' ? 'bg-green-100' : 'bg-muted'}`}>
                        <MessageSquare className={`h-4 w-4 ${instance.status === 'connected' ? 'text-green-600' : 'text-muted-foreground'}`} />
                      </div>
                      <span className="font-medium">{instance.instance_name}</span>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" onClick={e => e.stopPropagation()}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t('whatsapp.confirmDelete')}</AlertDialogTitle>
                          <AlertDialogDescription>{t('common.noUndo')}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteInstance(instance.id)}>{t('common.delete')}</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                  {getStatusBadge(instance.status)}
                  {instance.phone_number && (
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <Phone className="h-3 w-3" />{instance.phone_number}
                    </p>
                  )}

                  {/* QR Code */}
                  {instance.status === 'connecting' && instance.qr_code && (
                    <div className="mt-3 p-3 bg-card rounded-lg border text-center">
                      <img
                        src={
                          instance.qr_code.startsWith('data:image')
                            ? instance.qr_code
                            : `data:image/png;base64,${instance.qr_code}`
                        }
                        alt={`QR code WhatsApp da instância ${instance.instance_name}`}
                        className="mx-auto max-w-[150px]"
                        loading="lazy"
                      />
                      <p className="text-xs text-muted-foreground mt-1">{t('whatsapp.scanWithWhatsapp')}</p>
                    </div>
                  )}

                  <div className="flex gap-2 mt-3">
                    {instance.status === 'connected' ? (
                      <>
                        <Button size="sm" variant="outline" className="flex-1" onClick={e => { e.stopPropagation(); checkStatus(instance); }}>
                          <RefreshCw className="mr-1 h-3 w-3" />{t('whatsapp.refresh')}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="flex-1"
                          onClick={e => { e.stopPropagation(); disconnectInstance(instance); }}
                          disabled={connecting === instance.id}
                        >
                          {connecting === instance.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="mr-1 h-3 w-3" />}
                          {t('whatsapp.disconnect')}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        onClick={e => { e.stopPropagation(); connectInstance(instance); }}
                        disabled={connecting === instance.id}
                      >
                        {connecting === instance.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="mr-1 h-3 w-3" />}
                        {connecting === instance.id ? t('whatsapp.generating') : t('whatsapp.connect')}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Main Content Area with Tabs */}
          {selectedInstance?.status === 'connected' ? (
            <div className="lg:col-span-2">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="chat" className="gap-2">
                    <MessageSquare className="h-4 w-4" />{t('whatsapp.tabs.chat')}
                  </TabsTrigger>
                  <TabsTrigger value="queue" className="gap-2">
                    <Clock className="h-4 w-4" />{t('whatsapp.tabs.queue')}
                  </TabsTrigger>
                  <TabsTrigger value="history" className="gap-2">
                    <History className="h-4 w-4" />{t('whatsapp.tabs.history')}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="chat" className="mt-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Contacts List */}
                    <Card className="border-border/50">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Users className="h-5 w-5" />{t('whatsapp.visitors')}
                        </CardTitle>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder={t('common.search') + "..."}
                            value={visitorSearch}
                            onChange={e => setVisitorSearch(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <ScrollArea className="h-[350px]">
                          {filteredVisitors.length > 0 ? filteredVisitors.map(visitor => (
                            <div
                              key={visitor.id}
                              className={`p-3 border-b cursor-pointer hover:bg-muted/50 transition-colors ${selectedVisitor?.id === visitor.id ? 'bg-green-50 dark:bg-green-950/30' : ''}`}
                            >
                              <div className="flex items-center gap-3" onClick={() => setSelectedVisitor(visitor)}>
                                <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                                  <span className="text-green-700 font-medium">{visitor.full_name.charAt(0)}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{visitor.full_name}</p>
                                  <p className="text-xs text-muted-foreground">{visitor.phone}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setHistoryVisitor(visitor);
                                      setShowHistory(true);
                                    }}
                                    title={t('whatsapp.viewHistory')}
                                  >
                                    <History className="h-4 w-4" />
                                  </Button>
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${visitor.status === 'checked_in' ? 'bg-green-100 text-green-700' : visitor.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-muted text-muted-foreground'}`}>
                                    {visitor.status === 'checked_in' ? t('visitors.status.active') : visitor.status === 'pending' ? t('visitors.status.pending') : t('visitors.status.finished')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )) : (
                            <div className="p-6 text-center text-muted-foreground">
                              <Phone className="h-8 w-8 mx-auto mb-2 opacity-50" />
                              <p className="text-sm">{t('campaigns.noRecipients')}</p>
                            </div>
                          )}
                        </ScrollArea>
                      </CardContent>
                    </Card>

                    {/* Chat Area */}
                    <Card className="border-border/50">
                      <CardHeader className="pb-3 border-b">
                        {selectedVisitor ? (
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                              <span className="text-green-700 font-medium">{selectedVisitor.full_name.charAt(0)}</span>
                            </div>
                            <div>
                              <CardTitle className="text-lg">{selectedVisitor.full_name}</CardTitle>
                              <p className="text-xs text-muted-foreground">{selectedVisitor.phone}</p>
                            </div>
                          </div>
                        ) : (
                          <CardTitle className="text-lg">Chat WhatsApp</CardTitle>
                        )}
                      </CardHeader>
                      <CardContent className="p-0 flex flex-col h-[350px]">
                        {/* Messages */}
                        <ScrollArea className="flex-1 p-4">
                          {chatMessages.length === 0 ? (
                            <div className="h-full flex items-center justify-center text-muted-foreground">
                              <div className="text-center">
                                <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
                                <p className="text-sm">{t('whatsapp.selectVisitorToStart')}</p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {chatMessages.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                                  <div className={`max-w-[80%] p-3 rounded-lg ${msg.direction === 'outbound' ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                                    <p className="text-sm">{msg.content}</p>
                                    <p className="text-xs opacity-70 mt-1">
                                      {new Date(msg.created_at).toLocaleTimeString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT', { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                  </div>
                                </div>
                              ))}
                              <div ref={chatEndRef} />
                            </div>
                          )}
                        </ScrollArea>

                        {/* Send Message */}
                        <div className="p-4 border-t space-y-3">
                          <div className="flex gap-2">
                            <Select value={sendToFilter} onValueChange={setSendToFilter}>
                              <SelectTrigger className="w-40">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="single">{t('whatsapp.filters.single')}</SelectItem>
                                <SelectItem value="all">{t('whatsapp.filters.all')}</SelectItem>
                                <SelectItem value="pending">{t('whatsapp.filters.pending')}</SelectItem>
                                <SelectItem value="checked_in">{t('whatsapp.filters.active')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex gap-2">
                            <Textarea
                              value={newMessage}
                              onChange={e => setNewMessage(e.target.value)}
                              placeholder={t('whatsapp.writeMessage') + "..."}
                              className="resize-none"
                              rows={2}
                            />
                            <Button
                              className="bg-green-600 hover:bg-green-700 h-auto"
                              onClick={sendToFilter === 'single' ? sendMessage : sendBulkMessage}
                              disabled={sendingMessage || !newMessage.trim()}
                            >
                              {sendingMessage ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="queue" className="mt-4">
                  {companyId && selectedInstance && (
                    <MessageQueue
                      companyId={companyId}
                      instanceId={selectedInstance.id}
                      instanceName={selectedInstance.instance_name}
                    />
                  )}
                </TabsContent>

                <TabsContent value="history" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <History className="h-5 w-5 text-green-600" />
                        Histórico de Conversas
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        Selecione um visitante para ver a troca completa de mensagens.
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Pesquisar por nome ou telefone..."
                            value={visitorSearch}
                            onChange={(e) => setVisitorSearch(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                        <div className="grid gap-3">
                          {filteredVisitors.slice(0, 15).map(visitor => (
                            <div
                              key={visitor.id}
                              className="flex items-center justify-between p-4 border rounded-xl hover:bg-muted/50 transition-colors cursor-pointer group"
                              onClick={() => {
                                setHistoryVisitor(visitor);
                                setShowHistory(true);
                              }}
                            >
                              <div className="flex items-center gap-4">
                                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-lg group-hover:scale-110 transition-transform">
                                  {visitor.full_name.charAt(0)}
                                </div>
                                <div>
                                  <p className="font-semibold">{visitor.full_name}</p>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm text-muted-foreground">{visitor.phone}</p>
                                    <span className={`h-2 w-2 rounded-full ${visitor.status === 'checked_in' ? 'bg-green-500' : 'bg-gray-300'}`} />
                                  </div>
                                </div>
                              </div>
                              <Button variant="outline" size="sm" className="rounded-full px-4">
                                <History className="h-4 w-4 mr-2" />
                                Ver Troca de Mensagens
                              </Button>
                            </div>
                          ))}
                          {filteredVisitors.length === 0 && (
                            <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-xl">
                              <Search className="h-10 w-10 mx-auto mb-2 opacity-20" />
                              <p>Nenhum visitante encontrado.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <Card className="lg:col-span-2 border-border/50">
              <CardContent className="p-12 text-center">
                <MessageSquare className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
                <h3 className="text-lg font-medium mb-2">
                  {selectedInstance ? t('whatsapp.instanceNotConnectedTitle') : t('whatsapp.selectInstanceTitle')}
                </h3>
                <p className="text-muted-foreground">
                  {selectedInstance ? t('whatsapp.connectToStart') : t('whatsapp.selectConnectedInstance')}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
