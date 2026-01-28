import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Mail, Send, Users, AlertCircle, Info, CheckCircle, FileText, MessageSquare, User as UserIcon, Phone } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Trash2, Edit2, Save, X, RefreshCw, QrCode, Loader2, Wifi, WifiOff, Signal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function SuperAdminCommunication() {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [audience, setAudience] = useState('all'); // all, active_admins, specific_user, arbitrary_number
    const [specificEmail, setSpecificEmail] = useState('');
    const [arbitraryNumber, setArbitraryNumber] = useState('');

    const [subject, setSubject] = useState('');
    const [content, setContent] = useState('');
    const [template, setTemplate] = useState('custom');
    const [channel, setChannel] = useState<'email' | 'whatsapp'>('email');

    // Global Templates State
    const [globalTemplates] = useState<any[]>([]); // This would normally come from an API
    const [localGlobalTemplates, setLocalGlobalTemplates] = useState<any[]>([]);
    const [editingTemplate, setEditingTemplate] = useState<any>(null);
    const [templateForm, setTemplateForm] = useState({ name: '', subject: '', content: '', channel: 'email', category: 'general' });

    // WhatsApp System Instance State
    const [systemInstance, setSystemInstance] = useState<any>(null);
    const [instanceStatus, setInstanceStatus] = useState<'none' | 'disconnected' | 'qr_ready' | 'connected'>('none');
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [pollingInstance, setPollingInstance] = useState(false);

    const templates = {
        custom: { subject: '', content: '' },
        maintenance: {
            subject: 'Aviso de Manutenção Programada - PortaControl',
            content: 'Estimado utilizador,\n\nInformamos que o sistema passará por manutenção no dia [DATA] às [HORA]. O serviço poderá ficar indisponível por cerca de 30 minutos.\n\nAgradecemos a compreensão,\nEquipa PortaControl.'
        },
        payment_alert: {
            subject: 'Aviso de Pagamento Pendente',
            content: 'Olá,\n\nNotámos que a sua subscrição está pendente de renovação. Para evitar interrupções no serviço, por favor regularize o pagamento o mais breve possível.\n\nCumprimentos,\nEquipa Financeira.'
        },
        new_feature: {
            subject: 'Novidades no PortaControl! 🚀',
            content: 'Olá!\n\nTemos o prazer de anunciar novas funcionalidades no sistema:\n- [FUNCIONALIDADE 1]\n- [FUNCIONALIDADE 2]\n\nAceda agora para experimentar.\n\nCumprimentos,\nPortaControl.'
        },
        holiday: {
            subject: 'Celebração Festiva',
            content: 'Estimados parceiros,\n\nA equipa do PortaControl deseja a todos umas boas festas e um próspero ano novo!\n\nEstaremos disponíveis para suporte urgente através do email habitual.'
        }
    };

    const handleTemplateChange = (val: string) => {
        setTemplate(val);
        const tmpl = (templates as any)[val] || localGlobalTemplates.find(t => t.id === val);
        if (tmpl) {
            setSubject(tmpl.subject || '');
            setContent(tmpl.content || '');
        }
    };

    const fetchGlobalTemplates = async () => {
        const { data, error } = await supabase
            .from('message_templates')
            .select('*')
            .is('company_id', null)
            .order('created_at', { ascending: false });
        if (!error) setLocalGlobalTemplates(data || []);
    };

    const fetchSystemInstance = async () => {
        const { data, error } = await supabase
            .from('whatsapp_instances')
            .select('*')
            .is('company_id', null)
            .maybeSingle();

        if (!error && data) {
            setSystemInstance(data);
            setInstanceStatus(data.status === 'connected' ? 'connected' : 'disconnected');
            if (data.status !== 'connected') {
                fetchQRCode(data.instance_name);
            }
        } else {
            setSystemInstance(null);
            setInstanceStatus('none');
        }
    };

    const fetchQRCode = async (name: string) => {
        try {
            const { data, error } = await supabase.functions.invoke('whatsapp', {
                body: { action: 'get-qr', instance_name: name }
            });

            // Log for debugging
            console.log('QR Response:', data);

            if (!error && (data?.base64 || data?.qrcode?.base64)) {
                setQrCode(data.base64 || data.qrcode.base64);
                setInstanceStatus('qr_ready');

                // Start polling if not already
                if (!pollingInstance) setPollingInstance(true);
            } else if (data?.instance?.state === 'CONNECTED') {
                setInstanceStatus('connected');
                setPollingInstance(false);
            }
        } catch (err) {
            console.error('Error fetching QR:', err);
        }
    };

    const handleCreateSystemInstance = async () => {
        setLoading(true);
        const name = `Sistema-${Math.floor(Math.random() * 9000) + 1000}`;
        try {
            const { data, error } = await supabase.functions.invoke('whatsapp', {
                body: { action: 'create-instance', instance_name: name, company_id: null }
            });
            if (error) throw error;
            toast({ title: 'Instância gerada!', description: 'O QR Code aparecerá em instantes.' });
            fetchSystemInstance();
        } catch (error: any) {
            toast({ title: 'Erro ao gerar', description: error.message, variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleConfigureWebhook = async () => {
        if (!systemInstance?.instance_name) {
            toast({ title: 'Erro', description: 'Nenhuma instância encontrada', variant: 'destructive' });
            return;
        }

        setLoading(true);
        try {
            const { data, error } = await supabase.functions.invoke('whatsapp', {
                body: { action: 'configure-webhook', instance_name: systemInstance.instance_name }
            });
            
            if (error) throw error;
            
            toast({ 
                title: 'Webhook configurado!', 
                description: 'O webhook foi configurado com sucesso. As mensagens recebidas agora aparecerão no chat.' 
            });
        } catch (error: any) {
            toast({ 
                title: 'Erro ao configurar webhook', 
                description: error.message || 'Falha ao configurar webhook', 
                variant: 'destructive' 
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchGlobalTemplates();
        fetchSystemInstance();
    }, []);

    // Polling effect for connection status
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (pollingInstance && systemInstance && instanceStatus !== 'connected') {
            interval = setInterval(() => {
                fetchSystemInstance();
            }, 5000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [pollingInstance, systemInstance, instanceStatus]);

    const handleSaveTemplate = async () => {
        if (!templateForm.name || !templateForm.content) {
            toast({ title: 'Campos obrigatórios', description: 'Preencha o nome e conteúdo do template.', variant: 'destructive' });
            return;
        }

        setLoading(true);
        try {
            if (editingTemplate) {
                const { error } = await supabase
                    .from('message_templates')
                    .update(templateForm)
                    .eq('id', editingTemplate.id);
                if (error) throw error;
                toast({ title: 'Template atualizado!' });
            } else {
                const { error } = await supabase
                    .from('message_templates')
                    .insert([{ ...templateForm, company_id: null, is_active: true, is_default: false }]);
                if (error) throw error;
                toast({ title: 'Template criado!' });
            }
            setEditingTemplate(null);
            setTemplateForm({ name: '', subject: '', content: '', channel: 'email', category: 'general' });
            fetchGlobalTemplates();
        } catch (error: any) {
            toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const deleteTemplate = async (id: string) => {
        if (!confirm('Tem certeza que deseja eliminar este template?')) return;
        try {
            const { error } = await supabase.from('message_templates').delete().eq('id', id);
            if (error) throw error;
            toast({ title: 'Template removido!' });
            fetchGlobalTemplates();
        } catch (error: any) {
            toast({ title: 'Erro ao remover', description: error.message, variant: 'destructive' });
        }
    };

    const handleSend = async () => {
        // Validation
        if (channel === 'email' && audience !== 'arbitrary_number' && !subject) {
            toast({ title: 'Campo obrigatório', description: 'Preencha o assunto do email.', variant: 'destructive' });
            return;
        }

        if (!content) {
            toast({ title: 'Campo obrigatório', description: 'Preencha o conteúdo da mensagem.', variant: 'destructive' });
            return;
        }

        if (audience === 'specific_user' && !specificEmail) {
            toast({ title: 'Campo obrigatório', description: 'Preencha o email/telefone do destinatário.', variant: 'destructive' });
            return;
        }

        if (audience === 'arbitrary_number' && !arbitraryNumber) {
            toast({ title: 'Campo obrigatório', description: 'Preencha o número de telefone.', variant: 'destructive' });
            return;
        }

        setLoading(true);
        try {
            if (channel === 'whatsapp') {
                const { data, error } = await supabase.functions.invoke('send-bulk-whatsapp', {
                    body: {
                        content,
                        audience: audience === 'arbitrary_number' ? 'specific_user' : audience,
                        specific_phone: audience === 'arbitrary_number' ? arbitraryNumber : specificEmail
                    }
                });

                if (error) throw error;
                toast({
                    title: 'Mensagens WhatsApp enviadas!',
                    description: `Mensagem enviada com sucesso para ${data?.count || 'os destinatários'}.`
                });
            } else {
                const { data, error } = await supabase.functions.invoke('send-bulk-email', {
                    body: {
                        subject,
                        content,
                        audience: audience === 'arbitrary_number' ? 'specific_user' : audience,
                        specific_email: specificEmail || arbitraryNumber
                    }
                });

                if (error) throw error;
                toast({
                    title: 'Emails enviados!',
                    description: `Mensagem enviada com sucesso para ${data?.count || 'os destinatários'}.`
                });
            }

            // Reset only if not specific number (to allow multiple tests)
            if (audience !== 'arbitrary_number') {
                setSubject('');
                setContent('');
                setTemplate('custom');
            }
        } catch (error: any) {
            console.error('Erro ao enviar:', error);
            toast({ title: 'Erro no envio', description: error.message || 'Falha ao comunicar com o servidor.', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Central de Comunicação</h1>
                <p className="text-muted-foreground">Envio de comunicados e gestão de templates globais.</p>
            </div>

            <Tabs defaultValue="broadcast" className="space-y-6">
                <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
                    <TabsTrigger value="broadcast">
                        <Send className="h-4 w-4 mr-2" /> Transmissão
                    </TabsTrigger>
                    <TabsTrigger value="templates">
                        <FileText className="h-4 w-4 mr-2" /> Templates
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="broadcast" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 space-y-6">
                            <Card className="border-border/50 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <MessageSquare className="h-5 w-5 text-primary" />
                                        Compor Transmissão
                                    </CardTitle>
                                    <CardDescription>Envie avisos para toda a base ou destinatários específicos.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">

                                    {/* Channel Selector */}
                                    <div className="space-y-3">
                                        <Label>Canal de Comunicação</Label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <button
                                                onClick={() => setChannel('email')}
                                                className={`flex items-center gap-3 p-4 border rounded-xl transition-all ${channel === 'email' ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'hover:border-primary/50 bg-background'}`}
                                            >
                                                <div className={`p-2 rounded-lg ${channel === 'email' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                                    <Mail className="h-5 w-5" />
                                                </div>
                                                <div className="text-left">
                                                    <p className="font-bold text-sm text-foreground">Email</p>
                                                    <p className="text-xs text-muted-foreground">Envio em massa via SMTP</p>
                                                </div>
                                            </button>

                                            <button
                                                onClick={() => setChannel('whatsapp')}
                                                className={`flex items-center gap-3 p-4 border rounded-xl transition-all ${channel === 'whatsapp' ? 'border-success bg-success/5 ring-2 ring-success/20' : 'hover:border-success/50 bg-background'}`}
                                            >
                                                <div className={`p-2 rounded-lg ${channel === 'whatsapp' ? 'bg-success text-success-foreground' : 'bg-muted text-muted-foreground'}`}>
                                                    <MessageSquare className="h-5 w-5" />
                                                </div>
                                                <div className="text-left">
                                                    <p className="font-bold text-sm text-foreground">WhatsApp Global</p>
                                                    <div className="flex items-center gap-1">
                                                        <div className={`h-1.5 w-1.5 rounded-full ${instanceStatus === 'connected' ? 'bg-success' : 'bg-muted'}`} />
                                                        <p className="text-[10px] text-muted-foreground">
                                                            {instanceStatus === 'connected' ? 'Conectado' : 'Não Configurado'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    {channel === 'whatsapp' && (instanceStatus !== 'connected') ? (
                                        <div className="bg-muted/30 rounded-2xl p-8 border-2 border-dashed border-muted flex flex-col items-center justify-center text-center space-y-6">
                                            {instanceStatus === 'none' ? (
                                                <>
                                                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                                                        <QrCode className="h-8 w-8 text-primary" />
                                                    </div>
                                                    <div className="max-w-xs">
                                                        <h3 className="font-bold text-lg">Conectar WhatsApp Global</h3>
                                                        <p className="text-sm text-muted-foreground mt-1">
                                                            Gere uma instância para o sistema poder enviar mensagens em massa usando o seu número.
                                                        </p>
                                                    </div>
                                                    <Button onClick={handleCreateSystemInstance} disabled={loading} className="px-8 h-12">
                                                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                                                        Gerar Instância do Sistema
                                                    </Button>
                                                </>
                                            ) : (
                                                <div className="w-full flex flex-col items-center space-y-4">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <Badge variant="outline" className="text-warning border-warning bg-warning/5">
                                                            <Signal className="h-3 w-3 mr-1 animate-pulse" /> Aguardando Scan
                                                        </Badge>
                                                        <Button variant="ghost" size="sm" onClick={fetchSystemInstance} className="h-7 text-[10px]">
                                                            <RefreshCw className="h-3 w-3 mr-1" /> Atualizar
                                                        </Button>
                                                    </div>

                                                    {qrCode ? (
                                                        <div className="bg-white p-4 rounded-xl shadow-lg border-4 border-white">
                                                            <img src={qrCode} alt="WhatsApp QR Code" className="w-48 h-48" />
                                                        </div>
                                                    ) : (
                                                        <div className="h-48 w-48 bg-muted rounded-lg flex items-center justify-center">
                                                            <Loader2 className="h-8 w-8 text-muted-foreground animate-spin" />
                                                        </div>
                                                    )}

                                                    <div className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                                                        Escaneie o código com o seu telemóvel para associar o dispositivo ao PortaControl.
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                            {/* Webhook Configuration Alert */}
                                            <div className="mb-4 p-4 bg-warning/10 border border-warning/20 rounded-lg">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle className="h-5 w-5 text-warning mt-0.5" />
                                                    <div className="flex-1">
                                                        <p className="text-sm font-medium text-foreground mb-1">
                                                            Configurar Webhook para Receber Mensagens
                                                        </p>
                                                        <p className="text-xs text-muted-foreground mb-3">
                                                            Para receber mensagens dos clientes no chat, é necessário configurar o webhook. Clique no botão abaixo para configurar automaticamente.
                                                        </p>
                                                        <Button 
                                                            onClick={handleConfigureWebhook} 
                                                            disabled={loading}
                                                            size="sm"
                                                            variant="outline"
                                                            className="border-warning text-warning hover:bg-warning/10"
                                                        >
                                                            {loading ? (
                                                                <>
                                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                    Configurando...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <RefreshCw className="mr-2 h-4 w-4" />
                                                                    Configurar Webhook Agora
                                                                </>
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Audience Selector */}
                                            <div className="space-y-3">
                                                <Label>Destinatários</Label>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <button
                                                        onClick={() => setAudience('all')}
                                                        className={`p-3 border rounded-lg text-center transition-all ${audience === 'all' ? 'bg-primary/10 border-primary text-primary font-medium' : 'hover:bg-muted'}`}
                                                    >
                                                        <Users className="h-4 w-4 mx-auto mb-1" />
                                                        <span className="text-xs text-foreground">Todos</span>
                                                    </button>
                                                    <button
                                                        onClick={() => setAudience('specific_user')}
                                                        className={`p-3 border rounded-lg text-center transition-all ${audience === 'specific_user' ? 'bg-primary/10 border-primary text-primary font-medium' : 'hover:bg-muted'}`}
                                                    >
                                                        <UserIcon className="h-4 w-4 mx-auto mb-1" />
                                                        <span className="text-xs text-foreground">Registado</span>
                                                    </button>
                                                    <button
                                                        onClick={() => setAudience('arbitrary_number')}
                                                        className={`p-3 border rounded-lg text-center transition-all ${audience === 'arbitrary_number' ? 'bg-primary/10 border-primary text-primary font-medium' : 'hover:bg-muted'}`}
                                                    >
                                                        <Phone className="h-4 w-4 mx-auto mb-1" />
                                                        <span className="text-xs text-foreground">Qualquer Número</span>
                                                    </button>
                                                </div>

                                                {audience === 'specific_user' && (
                                                    <div className="pt-2 animate-in fade-in slide-in-from-top-1">
                                                        <Input
                                                            value={specificEmail}
                                                            onChange={(e) => setSpecificEmail(e.target.value)}
                                                            placeholder={channel === 'whatsapp' ? 'Número de telefone registado...' : 'Email registado...'}
                                                        />
                                                    </div>
                                                )}

                                                {audience === 'arbitrary_number' && (
                                                    <div className="pt-2 animate-in fade-in slide-in-from-top-1">
                                                        <Input
                                                            value={arbitraryNumber}
                                                            onChange={(e) => setArbitraryNumber(e.target.value)}
                                                            placeholder="Número (ex: +258840000000)..."
                                                        />
                                                        <p className="text-[10px] text-muted-foreground mt-1 px-1 italic">
                                                            * Use formato internacional para WhatsApp.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Template & Editor */}
                                            <div className="space-y-4 pt-4 border-t">
                                                <div className="flex items-center justify-between">
                                                    <Label>Conteúdo da Mensagem</Label>
                                                    <Select value={template} onValueChange={handleTemplateChange}>
                                                        <SelectTrigger className="w-[200px] h-8 text-xs">
                                                            <SelectValue placeholder="Modelo rápido" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="custom">Em Branco</SelectItem>
                                                            {Object.keys(templates).filter(k => k !== 'custom').map(k => (
                                                                <SelectItem key={k} value={k}>{k.charAt(0).toUpperCase() + k.slice(1).replace('_', ' ')}</SelectItem>
                                                            ))}
                                                            {localGlobalTemplates.map(t => (
                                                                <SelectItem key={t.id} value={t.id}>{t.name} (Global)</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                {channel === 'email' && (
                                                    <div className="space-y-2">
                                                        <Label className="text-xs">Assunto</Label>
                                                        <Input
                                                            value={subject}
                                                            onChange={(e) => setSubject(e.target.value)}
                                                            placeholder="Digite o assunto do email..."
                                                        />
                                                    </div>
                                                )}

                                                <div className="space-y-2">
                                                    <Label className="text-xs">Corpo da Mensagem</Label>
                                                    <Textarea
                                                        value={content}
                                                        onChange={(e) => setContent(e.target.value)}
                                                        placeholder="Escreva aqui a sua mensagem..."
                                                        rows={10}
                                                        className="font-mono text-sm resize-none"
                                                    />
                                                </div>
                                            </div>

                                            <Button onClick={handleSend} disabled={loading} className={`w-full h-12 text-base ${channel === 'whatsapp' ? 'bg-success hover:bg-success/90' : 'bg-primary hover:bg-primary/90'}`}>
                                                {loading ? (
                                                    <>
                                                        <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
                                                        A processar envio...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Send className="mr-2 h-5 w-5" />
                                                        Enviar {channel === 'whatsapp' ? 'WhatsApp' : 'Email'} agora
                                                    </>
                                                )}
                                            </Button>
                                        </>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right Column: Preview/Tips */}
                        <div className="space-y-6">
                            <Card className="border-border/50 bg-muted/20">
                                <CardHeader>
                                    <CardTitle className="text-sm">Regras de Transmissão</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4 text-xs text-muted-foreground">
                                    <div className="flex gap-2">
                                        <AlertCircle className="h-4 w-4 text-warning shrink-0" />
                                        <p><span className="font-bold text-foreground">Anti-Spam:</span> Evite enviar muitas mensagens em curtos intervalos para não bloquear o seu chip.</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Info className="h-4 w-4 text-blue-500 shrink-0" />
                                        <p><span className="font-bold text-foreground">Horários:</span> Recomendamos enviar entre as 09:00 e 17:00 para maior taxa de conversão.</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <CheckCircle className="h-4 w-4 text-success shrink-0" />
                                        <p><span className="font-bold text-foreground">Personalização:</span> Mensagens com o nome do cliente tendem a ser 40% mais eficazes.</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-border/50">
                                <CardHeader>
                                    <CardTitle className="text-sm">Variáveis Suportadas</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3 font-mono text-[10px]">
                                    <div className="flex justify-between p-2 bg-muted rounded">
                                        <span>[NOME]</span>
                                        <span className="text-muted-foreground">Nome do utilizador</span>
                                    </div>
                                    <div className="flex justify-between p-2 bg-muted rounded">
                                        <span>[EMPRESA]</span>
                                        <span className="text-muted-foreground">Nome da empresa</span>
                                    </div>
                                    <div className="flex justify-between p-2 bg-muted rounded">
                                        <span>[DATA]</span>
                                        <span className="text-muted-foreground">Data atual</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="templates" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 space-y-4">
                            {localGlobalTemplates.length > 0 ? (
                                localGlobalTemplates.map((t) => (
                                    <Card key={t.id} className="border-border/50 hover:border-primary/50 transition-colors group">
                                        <CardContent className="p-4 flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className={`p-3 rounded-lg ${t.channel === 'whatsapp' ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary'}`}>
                                                    {t.channel === 'whatsapp' ? <MessageSquare className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-foreground">{t.name}</h3>
                                                    <p className="text-xs text-muted-foreground line-clamp-1">{t.subject || t.content.slice(0, 60)}...</p>
                                                </div>
                                            </div>
                                            <div className="flex gap-1">
                                                <Button size="icon" variant="ghost" onClick={() => {
                                                    setEditingTemplate(t);
                                                    setTemplateForm({ name: t.name, subject: t.subject || '', content: t.content, channel: t.channel, category: t.category });
                                                }}>
                                                    <Edit2 className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="text-destructive opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => deleteTemplate(t.id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))
                            ) : (
                                <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed rounded-2xl text-muted-foreground bg-muted/5">
                                    <FileText className="h-12 w-12 mb-4 opacity-10" />
                                    <p className="text-sm">Nenhum template global encontrado.</p>
                                    <Button variant="link" onClick={() => setTemplateForm({ ...templateForm, name: 'Novo Template' })}>Criar o primeiro</Button>
                                </div>
                            )}
                        </div>

                        <div className="space-y-6">
                            <Card className="border-border/50 shadow-md">
                                <CardHeader className="pb-4 border-b">
                                    <CardTitle className="text-base">{editingTemplate ? 'Editar Template Global' : 'Adicionar Novo Template'}</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-6">
                                    <div className="space-y-2">
                                        <Label>Nome do Modelo</Label>
                                        <Input
                                            value={templateForm.name}
                                            onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                                            placeholder="ex: Verificação de Segurança"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Canal</Label>
                                        <Select
                                            value={templateForm.channel}
                                            onValueChange={(v) => setTemplateForm({ ...templateForm, channel: v as any })}
                                        >
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="email">Email</SelectItem>
                                                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {templateForm.channel === 'email' && (
                                        <div className="space-y-2">
                                            <Label>Assunto Padrão</Label>
                                            <Input
                                                value={templateForm.subject}
                                                onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })}
                                                placeholder="Assunto que aparecerá no email..."
                                            />
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label>Conteúdo Padrão</Label>
                                        <Textarea
                                            value={templateForm.content}
                                            onChange={(e) => setTemplateForm({ ...templateForm, content: e.target.value })}
                                            placeholder="Corpo da mensagem..."
                                            rows={8}
                                            className="font-mono text-sm"
                                        />
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                        {editingTemplate && (
                                            <Button variant="outline" className="flex-1" onClick={() => {
                                                setEditingTemplate(null);
                                                setTemplateForm({ name: '', subject: '', content: '', channel: 'email', category: 'general' });
                                            }}>Cancelar</Button>
                                        )}
                                        <Button className="flex-1" onClick={handleSaveTemplate} disabled={loading}>
                                            <Save className="h-4 w-4 mr-2" /> {editingTemplate ? 'Guardar Alterações' : 'Criar Template'}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
