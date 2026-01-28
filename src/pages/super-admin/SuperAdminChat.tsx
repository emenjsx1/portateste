import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
    MessageSquare,
    Search,
    Send,
    Loader2,
    Phone,
    User,
    ArrowLeft,
    Building2,
    RefreshCw,
    Plus,
    X,
    Paperclip,
    Image as ImageIcon,
    FileText,
    Check,
    CheckCheck,
    CalendarCheck,
    Clock,
    QrCode,
    Heart,
    Gift,
    Zap,
    Trash2
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ChatMessage {
    id: string;
    phone: string | null;
    content: string;
    direction: 'outbound' | 'inbound';
    created_at: string;
    company_id: string | null;
    instance_id: string | null;
    media_url?: string;
    message_type?: 'text' | 'image' | 'video' | 'document' | 'audio';
    status?: 'sent' | 'delivered' | 'read' | 'failed' | 'played';
    sender_id?: string | null;
    sender_name?: string;
    read_at?: string | null;
}

const quickTemplates: { id: string; label: string; icon: any; message: string }[] = [];

interface Conversation {
    phone: string;
    last_message: string;
    last_message_at: string;
    company_name?: string;
    company_id?: string;
    user_name?: string;
}

export default function SuperAdminChat() {
    const [loading, setLoading] = useState(true);
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [search, setSearch] = useState('');
    const [systemInstance, setSystemInstance] = useState<any>(null);
    const [isNewChatOpen, setIsNewChatOpen] = useState(false);
    const [newChatPhone, setNewChatPhone] = useState('');
    const [newChatMessage, setNewChatMessage] = useState('');
    const [newChatMode, setNewChatMode] = useState<'single' | 'broadcast'>('single');
    const [selectedConversationForNewChat, setSelectedConversationForNewChat] = useState<string>('');
    const [uploading, setUploading] = useState(false);
    const [limit, setLimit] = useState(50);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);
    const { toast } = useToast();
    const navigate = useNavigate();
    const { user } = useAuth();

    useEffect(() => {
        const loadData = async () => {
            await fetchSystemInstance();
            // Aguardar um pouco para garantir que a instância foi carregada
            setTimeout(() => {
                fetchConversations();
            }, 100);
        };
        loadData();
    }, []);
    
    // Recarregar conversas quando a instância do sistema estiver disponível
    useEffect(() => {
        if (systemInstance?.id) {
            fetchConversations();
        }
    }, [systemInstance?.id]);

    const fetchSystemInstance = async () => {
        try {
            const { data: instances } = await supabase
                .from('whatsapp_instances')
                .select('*')
                .eq('status', 'connected');

            // Strictly use instances with null company_id (True Global System Instances)
            const sys = instances?.find(i => i.company_id === null);

            setSystemInstance(sys);
        } catch (err) {
            console.error('Error fetching system instance:', err);
        }
    };

    const fetchConversations = async () => {
        setLoading(true);
        try {
            const systemInstanceId = systemInstance?.id;
            
            if (!systemInstanceId) {
                setConversations([]);
                setLoading(false);
                return;
            }

            // Buscar TODAS as mensagens da instância do sistema (clientes e utilizadores)
            // Não filtrar por visitor_id - queremos ver todas as conversas
            const { data: messages, error } = await supabase
                .from('message_logs')
                .select('phone, content, created_at, company_id, instance_id, visitor_id, companies(name)')
                .eq('instance_id', systemInstanceId)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Obter todos os números de telefone únicos
            const phoneNumbers = [...new Set(messages?.map((m: any) => m.phone).filter(Boolean) || [])];
            
            if (phoneNumbers.length === 0) {
                setConversations([]);
                setLoading(false);
                return;
            }

            // Buscar perfis que têm esses números de telefone (para mostrar nomes quando disponível)
            const { data: profiles } = await supabase
                .from('profiles')
                .select('phone, company_id, full_name')
                .in('phone', phoneNumbers);

            // Criar um Map com números de telefone -> nome do usuário
            const phoneToNameMap = new Map<string, string>();
            profiles?.forEach(p => {
                if (p.phone && p.full_name) {
                    phoneToNameMap.set(p.phone, p.full_name);
                }
            });

            // Criar conversas únicas - mostrar TODAS as conversas (clientes e utilizadores)
            const uniqueConvs: Record<string, Conversation> = {};

            messages?.forEach((msg: any) => {
                if (!msg.phone) return;

                // Se já existe uma conversa para este telefone, atualizar apenas se a mensagem for mais recente
                if (uniqueConvs[msg.phone]) {
                    const existingDate = new Date(uniqueConvs[msg.phone].last_message_at);
                    const newDate = new Date(msg.created_at);
                    if (newDate > existingDate) {
                        uniqueConvs[msg.phone].last_message = msg.content;
                        uniqueConvs[msg.phone].last_message_at = msg.created_at;
                    }
                } else {
                    // Criar nova conversa
                    uniqueConvs[msg.phone] = {
                        phone: msg.phone,
                        last_message: msg.content,
                        last_message_at: msg.created_at,
                        company_id: msg.company_id,
                        company_name: msg.companies?.name,
                        user_name: phoneToNameMap.get(msg.phone) || undefined
                    };
                }
            });

            setConversations(Object.values(uniqueConvs));
        } catch (err: any) {
            console.error('Error loading conversations:', err);
            toast({ title: 'Erro', description: 'Falha ao carregar conversas', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchMessages = async (phone: string, currentLimit = 50) => {
        try {
            const systemInstanceId = systemInstance?.id;
            
            if (!systemInstanceId) {
                console.warn('[SuperAdminChat] No system instance ID, cannot fetch messages');
                setMessages([]);
                return;
            }

            console.log(`[SuperAdminChat] Fetching messages for phone: ${phone}, instance: ${systemInstanceId}, limit: ${currentLimit}`);

            // Buscar TODAS as mensagens da instância do sistema para este telefone
            // Não filtrar por visitor_id - queremos ver todas as mensagens (clientes e utilizadores)
            const { data, error } = await supabase
                .from('message_logs')
                .select('*')
                .eq('phone', phone)
                .eq('instance_id', systemInstanceId)
                .order('created_at', { ascending: false }) // Get latest first
                .limit(currentLimit);

            if (error) {
                console.error('[SuperAdminChat] Error fetching messages:', error);
                throw error;
            }

            console.log(`[SuperAdminChat] ✅ Fetched ${data?.length || 0} messages (inbound + outbound)`);
            
            // Log message directions for debugging
            if (data && data.length > 0) {
                const inboundCount = data.filter((m: any) => m.direction === 'inbound').length;
                const outboundCount = data.filter((m: any) => m.direction === 'outbound').length;
                console.log(`[SuperAdminChat] Message breakdown: ${inboundCount} inbound, ${outboundCount} outbound`);
                
                // Log detalhes das mensagens inbound para debug
                const inboundMessages = data.filter((m: any) => m.direction === 'inbound');
                if (inboundMessages.length > 0) {
                    console.log('[SuperAdminChat] Inbound messages found:', inboundMessages.map((m: any) => ({
                        id: m.id,
                        content: m.content?.substring(0, 50),
                        created_at: m.created_at
                    })));
                }
            }

            // Buscar nomes dos senders para mensagens outbound - SEMPRE buscar
            const senderIds = [...new Set((data || []).filter((m: any) => m.direction === 'outbound' && m.sender_id).map((m: any) => m.sender_id))];
            let senderNamesMap = new Map<string, string>();
            
            if (senderIds.length > 0) {
                try {
                    const { data: senders, error: sendersError } = await supabase
                        .from('profiles')
                        .select('id, full_name')
                        .in('id', senderIds);
                    
                    if (sendersError) {
                        console.error('[SuperAdminChat] Error fetching sender names:', sendersError);
                    }
                    
                    senders?.forEach((sender: any) => {
                        if (sender.full_name) {
                            senderNamesMap.set(sender.id, sender.full_name.trim());
                        }
                    });
                    
                    console.log(`[SuperAdminChat] Loaded ${senderNamesMap.size} sender names`);
                } catch (err) {
                    console.error('[SuperAdminChat] Error fetching sender names:', err);
                }
            }

            // Processar mensagens para incluir nome do sender
            const processedMessages = (data || []).map((msg: any) => {
                // Garantir que direction está definido corretamente
                const direction = msg.direction || 'outbound'; // Default para outbound se não definido
                
                let senderName = null;
                if (direction === 'outbound' && msg.sender_id) {
                    senderName = senderNamesMap.get(msg.sender_id) || null;
                    if (!senderName) {
                        console.warn('[SuperAdminChat] No sender name found for sender_id:', msg.sender_id);
                    }
                } else if (direction === 'inbound') {
                    senderName = 'Cliente';
                }
                
                return {
                    ...msg,
                    direction: direction, // Garantir que direction está definido
                    sender_name: senderName
                };
            });

            // Reverse to show oldest first in chat
            setMessages((processedMessages as ChatMessage[]).reverse());
        } catch (err: any) {
            console.error('[SuperAdminChat] Error fetching messages:', err);
            toast({
                title: 'Erro',
                description: 'Falha ao carregar mensagens',
                variant: 'destructive'
            });
        }
    };

    const handleLoadMore = () => {
        const newLimit = limit + 50;
        setLimit(newLimit);
        if (selectedPhone) {
            fetchMessages(selectedPhone, newLimit);
        }
    };

    useEffect(() => {
        if (selectedPhone && systemInstance?.id) {
            fetchMessages(selectedPhone);

            // Real-time subscription for this phone (both inbound and outbound)
            const channel = supabase
                .channel(`chat-${selectedPhone}`)
                .on('postgres_changes', {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'message_logs',
                    filter: `phone=eq.${selectedPhone}`
                }, async (payload) => {
                    const newMessage = payload.new as any;
                    console.log('[SuperAdminChat] New message received via real-time:', {
                        id: newMessage.id,
                        direction: newMessage.direction,
                        phone: newMessage.phone,
                        contentLength: newMessage.content?.length,
                        instance_id: newMessage.instance_id
                    });
                    
                    // Verificar se a mensagem pertence à instância do sistema
                    // IMPORTANTE: Aceitar mensagens inbound E outbound
                    if (newMessage.instance_id === systemInstance?.id) {
                        console.log('[SuperAdminChat] Processing new message:', {
                            direction: newMessage.direction,
                            instance_match: true
                        });
                        
                        // Buscar nome do sender se for mensagem outbound
                        let senderName = null;
                        if (newMessage.direction === 'outbound' && newMessage.sender_id) {
                            try {
                                const { data: senderProfile } = await supabase
                                    .from('profiles')
                                    .select('full_name')
                                    .eq('id', newMessage.sender_id)
                                    .maybeSingle();
                                
                                if (senderProfile?.full_name) {
                                    senderName = senderProfile.full_name.trim();
                                }
                            } catch (err) {
                                console.error('[SuperAdminChat] Error fetching sender name:', err);
                            }
                        } else if (newMessage.direction === 'inbound') {
                            // Mensagens inbound sempre mostram "Cliente"
                            senderName = 'Cliente';
                            console.log('[SuperAdminChat] ✅ INBOUND message received from client:', {
                                id: newMessage.id,
                                content: newMessage.content?.substring(0, 50),
                                phone: newMessage.phone
                            });
                        }
                        
                        const processedMessage: ChatMessage = {
                            ...newMessage,
                            sender_name: senderName || (newMessage.direction === 'inbound' ? 'Cliente' : null)
                        };
                        
                        setMessages(prev => {
                            // Check if message already exists (avoid duplicates)
                            if (prev.some(m => m.id === processedMessage.id)) {
                                console.log('[SuperAdminChat] Message already exists, skipping');
                                return prev;
                            }
                            console.log('[SuperAdminChat] Adding new message to chat');
                            return [...prev, processedMessage];
                        });
                    } else {
                        console.log('[SuperAdminChat] Message filtered out (instance mismatch)', {
                            message_instance: newMessage.instance_id,
                            system_instance: systemInstance?.id
                        });
                    }
                })
                .subscribe();

            return () => {
                console.log('[SuperAdminChat] Cleaning up real-time subscription');
                supabase.removeChannel(channel);
            };
        } else if (!selectedPhone) {
            // Limpar mensagens apenas se não houver telefone selecionado
            console.log('[SuperAdminChat] No phone selected, clearing messages');
            setMessages([]);
        } else if (!systemInstance?.id) {
            // Se não há instância do sistema, não limpar mensagens (pode estar carregando)
            console.log('[SuperAdminChat] System instance not available yet');
        }
    }, [selectedPhone, systemInstance?.id]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = async (mediaUrl?: string, messageType: 'text' | 'image' | 'video' | 'document' | 'audio' = 'text', caption?: string) => {
        // Preservar quebras de linha - normalizar \r\n para \n
        const messageToSend = (caption || newMessage).replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        if (!selectedPhone || (!messageToSend.trim() && !mediaUrl) || !systemInstance) {
            toast({
                title: 'Atenção',
                description: !systemInstance ? 'Nenhuma instância WhatsApp conectada.' : 'Digite uma mensagem ou anexe um arquivo.',
                variant: 'destructive'
            });
            return;
        }

        setSending(true);
        try {
            const { error } = await supabase.functions.invoke('whatsapp', {
                body: {
                    action: 'send-message',
                    instance_name: systemInstance.instance_name,
                    phone: selectedPhone,
                    message: messageToSend,
                    mediaUrl,
                    messageType
                }
            });

            if (error) throw error;

            // Log the message manually as outbound
            const { data: insertedMessage } = await supabase.from('message_logs').insert({
                phone: selectedPhone,
                content: messageToSend || (mediaUrl ? `[${messageType}]` : ''),
                direction: 'outbound',
                channel: 'whatsapp',
                status: 'sent',
                instance_id: systemInstance.id,
                company_id: systemInstance.company_id,
                media_url: mediaUrl,
                message_type: messageType,
                sender_id: user?.id || null
            }).select().single();

            // Add message to local state immediately to show it
            if (insertedMessage) {
                // Buscar nome do sender para exibir imediatamente - SEMPRE buscar, nunca usar fallback
                let senderName = null;
                if (user?.id) {
                    try {
                        const { data: senderProfile, error: profileError } = await supabase
                            .from('profiles')
                            .select('full_name')
                            .eq('id', user.id)
                            .maybeSingle();
                        
                        if (profileError) {
                            console.error('[SuperAdminChat] Error fetching sender name:', profileError);
                        }
                        
                        if (senderProfile?.full_name) {
                            senderName = senderProfile.full_name.trim();
                            console.log('[SuperAdminChat] Sender name found:', senderName);
                        } else {
                            console.warn('[SuperAdminChat] No sender name found for user:', user.id);
                        }
                    } catch (err) {
                        console.error('[SuperAdminChat] Error fetching sender name:', err);
                    }
                }
                
                const messageWithSender: ChatMessage = {
                    ...insertedMessage,
                    sender_id: user?.id || null,
                    sender_name: senderName || null, // Não usar fallback "Você"
                    direction: 'outbound' // Garantir que está como outbound
                };
                
                setMessages(prev => {
                    // Verificar se já existe para evitar duplicatas
                    if (prev.some(m => m.id === messageWithSender.id)) {
                        return prev;
                    }
                    return [...prev, messageWithSender];
                });
                setTimeout(() => {
                    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
            }

            setNewMessage('');
        } catch (err: any) {
            toast({ title: 'Erro ao enviar', description: err.message, variant: 'destructive' });
        } finally {
            setSending(false);
        }
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
            const filePath = `${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('chat-attachments')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('chat-attachments')
                .getPublicUrl(filePath);

            let type: 'image' | 'video' | 'document' | 'audio' = 'document';
            if (file.type.startsWith('image/')) type = 'image';
            else if (file.type.startsWith('video/')) type = 'video';
            else if (file.type.startsWith('audio/')) type = 'audio';

            await handleSendMessage(publicUrl, type, newMessage); // Send with caption if any

        } catch (error: any) {
            toast({
                title: "Erro no upload",
                description: error.message,
                variant: "destructive"
            });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const filteredConversations = conversations.filter(c =>
        c.phone.includes(search) || c.last_message.toLowerCase().includes(search.toLowerCase())
    );

    const handleStartNewChat = async () => {
        if (!newChatMessage.trim() || !systemInstance) {
            toast({
                title: 'Atenção',
                description: 'Preencha a mensagem.',
                variant: 'destructive'
            });
            return;
        }

        // Preservar quebras de linha - normalizar \r\n para \n
        const normalizedMessage = newChatMessage.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        setSending(true);
        try {
            if (newChatMode === 'broadcast') {
                // Enviar para todos os destinatários das conversas existentes
                if (conversations.length === 0) {
                    toast({
                        title: 'Atenção',
                        description: 'Não há conversas para enviar broadcast.',
                        variant: 'destructive'
                    });
                    setSending(false);
                    return;
                }

                let successCount = 0;
                let errorCount = 0;

                for (const conv of conversations) {
                    if (!conv.phone) continue;

                    try {
                        const { error } = await supabase.functions.invoke('whatsapp', {
                            body: {
                                action: 'send-message',
                                instance_name: systemInstance.instance_name,
                                phone: conv.phone,
                                message: normalizedMessage
                            }
                        });

                        if (error) {
                            console.error(`[SuperAdminChat] Error sending to ${conv.phone}:`, error);
                            errorCount++;
                            continue;
                        }

                        // Log manually
                        await supabase.from('message_logs').insert({
                            phone: conv.phone,
                            content: normalizedMessage,
                            direction: 'outbound',
                            channel: 'whatsapp',
                            status: 'sent',
                            instance_id: systemInstance.id,
                            company_id: systemInstance.company_id,
                            sender_id: user?.id || null
                        });

                        successCount++;
                        
                        // Pequeno delay entre mensagens para evitar rate limiting
                        await new Promise(resolve => setTimeout(resolve, 500));
                    } catch (err) {
                        console.error(`[SuperAdminChat] Error sending to ${conv.phone}:`, err);
                        errorCount++;
                    }
                }

                toast({
                    title: 'Broadcast concluído',
                    description: `${successCount} mensagens enviadas${errorCount > 0 ? `, ${errorCount} falhas` : ''}.`
                });

                setIsNewChatOpen(false);
                setNewChatPhone('');
                setNewChatMessage('');
                setSelectedConversationForNewChat('');
                setNewChatMode('single');
                fetchConversations();
            } else {
                // Modo single - enviar para um destinatário
                if (!newChatPhone.trim()) {
                    toast({
                        title: 'Atenção',
                        description: 'Preencha o número de telefone ou escolha da lista.',
                        variant: 'destructive'
                    });
                    setSending(false);
                    return;
                }

                const cleanPhone = newChatPhone.replace(/\D/g, '');
                if (cleanPhone.length < 8) {
                    toast({ title: 'Erro', description: 'Número de telefone inválido.', variant: 'destructive' });
                    setSending(false);
                    return;
                }

                const { error } = await supabase.functions.invoke('whatsapp', {
                    body: {
                        action: 'send-message',
                        instance_name: systemInstance.instance_name,
                        phone: cleanPhone,
                        message: normalizedMessage
                    }
                });

                if (error) throw error;

                // Log manually
                const { data: insertedMessage } = await supabase.from('message_logs').insert({
                    phone: cleanPhone,
                    content: normalizedMessage,
                    direction: 'outbound',
                    channel: 'whatsapp',
                    status: 'sent',
                    instance_id: systemInstance.id,
                    company_id: systemInstance.company_id,
                    sender_id: user?.id || null
                }).select().single();

                toast({ title: 'Sucesso', description: 'Mensagem enviada!' });
                
                // Select the phone number to show the chat
                setSelectedPhone(cleanPhone);
                setIsNewChatOpen(false);
                setNewChatPhone('');
                setNewChatMessage('');
                setSelectedConversationForNewChat('');
                setNewChatMode('single');
                
                // Fetch messages for this phone to show the conversation
                setTimeout(() => {
                    fetchMessages(cleanPhone);
                }, 500);
                fetchConversations();
            }
        } catch (err: any) {
            toast({ title: 'Erro ao iniciar chat', description: err.message, variant: 'destructive' });
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="flex flex-col h-[calc(100vh-180px)] space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/super-admin/whatsapp')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <MessageSquare className="h-6 w-6 text-green-600" />
                        Live Chat Super Admin
                    </h1>
                </div>
                <div className="flex items-center gap-2">
                    {systemInstance && (
                        <div className="flex items-center gap-2 text-sm bg-green-50 text-green-700 px-3 py-1 rounded-full border border-green-200">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            Instância: {systemInstance.instance_name}
                        </div>
                    )}
                    <Button onClick={() => setIsNewChatOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" /> Iniciar Chat
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="outline" title="Limpar todos os logs">
                                <Trash2 className="h-4 w-4 mr-2" /> Limpar Logs
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Limpar Todos os Logs</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Tem certeza que deseja apagar TODOS os logs de mensagens? Esta ação não pode ser desfeita e apagará todos os históricos de conversas.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                    onClick={async () => {
                                        try {
                                            // Limpar TODOS os logs de mensagens
                                            // Usar uma condição que sempre é verdadeira (created_at >= data muito antiga)
                                            const { error } = await supabase
                                                .from('message_logs')
                                                .delete()
                                                .gte('created_at', '1970-01-01'); // Delete all (condição sempre verdadeira)
                                            
                                            if (error) throw error;
                                            
                                            toast({ title: 'Sucesso', description: 'Todos os logs foram apagados com sucesso.' });
                                            setMessages([]);
                                            setSelectedPhone(null);
                                            fetchConversations();
                                        } catch (err: any) {
                                            toast({ title: 'Erro', description: err.message, variant: 'destructive' });
                                        }
                                    }}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                    Apagar Todos
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>

            <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4 overflow-hidden">
                {/* Conversations List */}
                <Card className="md:col-span-1 flex flex-col overflow-hidden">
                    <div className="p-4 border-b">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Procurar conversa..."
                                className="pl-9"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <ScrollArea className="flex-1">
                        <div className="p-2 space-y-1">
                            {loading ? (
                                <div className="flex justify-center p-4">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : filteredConversations.length === 0 ? (
                                <p className="text-center text-sm text-muted-foreground p-4">Nenhuma conversa encontrada.</p>
                            ) : (
                                filteredConversations.map(conv => (
                                    <button
                                        key={conv.phone}
                                        onClick={() => setSelectedPhone(conv.phone)}
                                        className={`w-full text-left p-3 rounded-lg transition-colors ${selectedPhone === conv.phone ? 'bg-primary/10 border-primary/20 border' : 'hover:bg-muted'
                                            }`}
                                    >
                                        <div className="flex justify-between items-start mb-1">
                                            <span className="font-semibold text-sm flex items-center gap-1">
                                                <User className="h-3 w-3" /> {conv.user_name || conv.phone}
                                            </span>
                                            <span className="text-[10px] text-muted-foreground">
                                                {format(new Date(conv.last_message_at), 'HH:mm', { locale: ptBR })}
                                            </span>
                                        </div>
                                        {!conv.user_name && (
                                            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mb-1">
                                                <Phone className="h-2.5 w-2.5" /> {conv.phone}
                                            </p>
                                        )}
                                        {conv.company_name && (
                                            <p className="text-[10px] text-primary font-medium flex items-center gap-1 mb-1">
                                                <Building2 className="h-2.5 w-2.5" /> {conv.company_name}
                                            </p>
                                        )}
                                        <p className="text-xs text-muted-foreground line-clamp-1">{conv.last_message}</p>
                                    </button>
                                ))
                            )}
                        </div>
                    </ScrollArea>
                </Card>

                {/* Chat Area */}
                <Card className="md:col-span-3 flex flex-col overflow-hidden bg-muted/20">
                    {selectedPhone ? (
                        <>
                            <div className="p-4 bg-card border-b flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                                        <User className="h-6 w-6 text-primary" />
                                    </div>
                                    <div>
                                        <p className="font-semibold">{conversations.find(c => c.phone === selectedPhone)?.user_name || selectedPhone}</p>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            {!conversations.find(c => c.phone === selectedPhone)?.user_name && (
                                                <span className="flex items-center gap-1">
                                                    <Phone className="h-3 w-3" /> {selectedPhone}
                                                </span>
                                            )}
                                            {conversations.find(c => c.phone === selectedPhone)?.company_name && (
                                                <span className="flex items-center gap-1">
                                                    <Building2 className="h-3 w-3" /> {conversations.find(c => c.phone === selectedPhone)?.company_name}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        onClick={async () => {
                                            if (systemInstance?.instance_name) {
                                                console.log('[SuperAdminChat] Configuring webhook for:', systemInstance.instance_name);
                                                try {
                                                    const response = await supabase.functions.invoke('whatsapp', {
                                                        body: { action: 'configure-webhook', instance_name: systemInstance.instance_name }
                                                    });
                                                    
                                                    if (response.error) {
                                                        console.error('[SuperAdminChat] Webhook configuration error:', response.error);
                                                        console.error('[SuperAdminChat] Full response:', JSON.stringify(response, null, 2));
                                                        
                                                        // Tentar extrair a mensagem de erro do response
                                                        let errorMessage = 'Erro desconhecido ao configurar webhook';
                                                        let errorDetails = '';
                                                        
                                                        try {
                                                            const errorObj = response.error as any;
                                                            
                                                            // Tentar diferentes formas de acessar o corpo da resposta
                                                            if (errorObj?.context?.body) {
                                                                const body = typeof errorObj.context.body === 'string' 
                                                                    ? JSON.parse(errorObj.context.body) 
                                                                    : errorObj.context.body;
                                                                errorMessage = body?.message || body?.error || errorMessage;
                                                                errorDetails = JSON.stringify(body, null, 2);
                                                            } else if (errorObj?.message) {
                                                                errorMessage = errorObj.message;
                                                            }
                                                            
                                                            // Tentar acessar via fetch diretamente para obter o corpo da resposta
                                                            if (!errorDetails || errorDetails === '{}') {
                                                                console.log('[SuperAdminChat] Attempting to fetch error details directly...');
                                                                try {
                                                                    const session = await supabase.auth.getSession();
                                                                    const accessToken = session.data.session?.access_token;
                                                                    
                                                                    if (accessToken) {
                                                                        const supabaseUrl = supabase.supabaseUrl || (window as any).__SUPABASE_URL__;
                                                                        const directResponse = await fetch(
                                                                            `${supabaseUrl}/functions/v1/whatsapp`,
                                                                            {
                                                                                method: 'POST',
                                                                                headers: {
                                                                                    'Content-Type': 'application/json',
                                                                                    'Authorization': `Bearer ${accessToken}`
                                                                                },
                                                                                body: JSON.stringify({ 
                                                                                    action: 'configure-webhook', 
                                                                                    instance_name: systemInstance.instance_name 
                                                                                })
                                                                            }
                                                                        );
                                                                        
                                                                        if (!directResponse.ok) {
                                                                            const errorBody = await directResponse.text();
                                                                            console.log('[SuperAdminChat] Direct fetch error body:', errorBody);
                                                                            try {
                                                                                const parsedError = JSON.parse(errorBody);
                                                                                errorMessage = parsedError?.message || parsedError?.error || errorMessage;
                                                                                errorDetails = JSON.stringify(parsedError, null, 2);
                                                                            } catch {
                                                                                errorDetails = errorBody;
                                                                                errorMessage = errorBody || errorMessage;
                                                                            }
                                                                        }
                                                                    }
                                                                } catch (fetchErr) {
                                                                    console.error('[SuperAdminChat] Error fetching error details:', fetchErr);
                                                                }
                                                            }
                                                        } catch (parseErr) {
                                                            console.error('[SuperAdminChat] Error parsing error response:', parseErr);
                                                        }
                                                        
                                                        toast({
                                                            title: 'Erro ao configurar webhook',
                                                            description: `${errorMessage}${errorDetails && errorDetails !== '{}' ? '\n\nDetalhes técnicos:\n' + errorDetails : '\n\nVerifique os logs do console para mais detalhes.'}`,
                                                            variant: 'destructive',
                                                            duration: 10000
                                                        });
                                                    } else {
                                                        console.log('[SuperAdminChat] ✅ Webhook configured successfully:', response.data);
                                                        toast({
                                                            title: 'Webhook configurado!',
                                                            description: 'O webhook foi configurado com sucesso. As mensagens recebidas agora aparecerão automaticamente aqui.',
                                                            duration: 5000
                                                        });
                                                    }
                                                } catch (err: any) {
                                                    console.error('[SuperAdminChat] Exception configuring webhook:', err);
                                                    toast({
                                                        title: 'Erro',
                                                        description: err?.message || 'Erro ao configurar webhook. Verifique os logs do console.',
                                                        variant: 'destructive',
                                                        duration: 8000
                                                    });
                                                }
                                            }
                                        }}
                                        title="Configurar webhook para receber mensagens"
                                    >
                                        <QrCode className="h-4 w-4" />
                                    </Button>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        onClick={() => {
                                            if (selectedPhone) {
                                                console.log('[SuperAdminChat] Manual refresh triggered');
                                                fetchMessages(selectedPhone);
                                            }
                                        }}
                                        title="Atualizar mensagens"
                                    >
                                        <RefreshCw className="h-4 w-4" />
                                    </Button>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" title="Limpar logs desta conversa">
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Limpar Logs da Conversa</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Tem certeza que deseja apagar todos os logs desta conversa? Esta ação não pode ser desfeita.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction
                                                    onClick={async () => {
                                                        if (!selectedPhone) return;
                                                        try {
                                                            const systemInstanceId = systemInstance?.id;
                                                            
                                                            // Limpar apenas mensagens desta conversa da instância do sistema
                                                            const { error } = await supabase
                                                                .from('message_logs')
                                                                .delete()
                                                                .eq('phone', selectedPhone)
                                                                .eq('instance_id', systemInstanceId || '');
                                                            
                                                            if (error) throw error;
                                                            
                                                            toast({ title: 'Sucesso', description: 'Logs da conversa apagados com sucesso.' });
                                                            setMessages([]);
                                                            fetchConversations();
                                                        } catch (err: any) {
                                                            toast({ title: 'Erro', description: err.message, variant: 'destructive' });
                                                        }
                                                    }}
                                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                >
                                                    Apagar
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>

                            <ScrollArea className="flex-1 p-4">
                                <div className="space-y-4">
                                    {messages.length >= limit && (
                                        <div className="flex justify-center">
                                            <Button variant="ghost" size="sm" onClick={handleLoadMore}>
                                                Carregar mais mensagens
                                            </Button>
                                        </div>
                                    )}

                                    {messages.length === 0 ? (
                                        <div className="text-center text-muted-foreground py-8">
                                            <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                            <p>Nenhuma mensagem ainda</p>
                                            <p className="text-sm mt-1">As mensagens enviadas e recebidas aparecerão aqui</p>
                                        </div>
                                    ) : (
                                        messages.map(msg => {
                                            // Garantir que direction está definido corretamente
                                            const direction = msg.direction || 'outbound';
                                            const isOutbound = direction === 'outbound';
                                            const isInbound = direction === 'inbound';
                                            
                                            return (
                                            <div
                                                key={msg.id}
                                                className={`flex w-full mb-3 ${isOutbound ? 'justify-end' : 'justify-start'}`}
                                            >
                                                <div
                                                    className={`max-w-[75%] p-3 rounded-2xl shadow-sm ${
                                                        isOutbound
                                                        ? 'bg-primary text-primary-foreground rounded-tr-none'
                                                        : 'bg-muted text-foreground rounded-tl-none border border-border'
                                                    }`}
                                                >
                                                    {/* Indicador visual com nome do remetente */}
                                                    {isInbound && (
                                                        <div className="text-xs font-semibold mb-1 opacity-90 text-foreground">
                                                            📩 {msg.sender_name || 'Cliente'}
                                                        </div>
                                                    )}
                                                    {isOutbound && (
                                                        <div className="text-xs font-semibold mb-1 opacity-90 text-primary-foreground">
                                                            📤 {msg.sender_name || 'Sistema'}
                                                        </div>
                                                    )}
                                                {msg.media_url && (
                                                    <div className="mb-2">
                                                        {msg.message_type === 'image' ? (
                                                            <img
                                                                src={msg.media_url}
                                                                alt="Anexo"
                                                                className="rounded-lg max-h-60 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                                                onClick={() => window.open(msg.media_url, '_blank')}
                                                            />
                                                        ) : msg.message_type === 'video' ? (
                                                            <video src={msg.media_url} controls className="rounded-lg max-h-60" />
                                                        ) : msg.message_type === 'audio' ? (
                                                            <audio src={msg.media_url} controls className="w-full min-w-[200px]" />
                                                        ) : (
                                                            <a
                                                                href={msg.media_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-2 p-2 bg-background/20 rounded hover:bg-background/30 transition-colors"
                                                            >
                                                                <FileText className="h-5 w-5" />
                                                                <span className="text-xs underline truncate max-w-[150px]">
                                                                    Ver anexo
                                                                </span>
                                                            </a>
                                                        )}
                                                    </div>
                                                )}

                                                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>

                                                <div className={`flex items-center justify-end gap-1 text-[10px] mt-1 ${isOutbound ? 'text-primary-foreground/70' : 'text-muted-foreground'
                                                    }`}>
                                                    <span>{format(new Date(msg.created_at), 'HH:mm', { locale: ptBR })}</span>
                                                    {isOutbound && (
                                                        <span>
                                                            {msg.read_at ? (
                                                                <CheckCheck className="h-3 w-3 text-blue-400" title="Lida" />
                                                            ) : (msg.status === 'read' || msg.status === 'played') ? (
                                                                <CheckCheck className="h-3 w-3 text-blue-300" title="Lida" />
                                                            ) : msg.status === 'delivered' ? (
                                                                <CheckCheck className="h-3 w-3" title="Entregue" />
                                                            ) : (
                                                                <Check className="h-3 w-3" title="Enviada" />
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                            );
                                        })
                                    )}
                                    <div ref={chatEndRef} />
                                </div>
                            </ScrollArea>

                            <div className="p-4 bg-card border-t space-y-3">
                                {quickTemplates.length > 0 && (
                                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                                        <Zap className="w-4 h-4 text-muted-foreground shrink-0" />
                                        {quickTemplates.map((template) => {
                                            const Icon = template.icon;
                                            return (
                                                <Button
                                                    key={template.id}
                                                    variant="outline"
                                                    size="sm"
                                                    className="shrink-0 gap-1.5 text-xs"
                                                    onClick={() => setNewMessage(template.message)}
                                                >
                                                    <Icon className="w-3.5 h-3.5" />
                                                    {template.label}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                )}

                                <form
                                    className="flex gap-2 items-end mt-2"
                                    onSubmit={e => {
                                        e.preventDefault();
                                        handleSendMessage();
                                    }}
                                >
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        onChange={handleFileUpload}
                                        accept="image/*,video/*,audio/*,application/pdf"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={uploading || sending}
                                    >
                                        {uploading ? (
                                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                                        ) : (
                                            <Paperclip className="h-5 w-5 text-muted-foreground" />
                                        )}
                                    </Button>
                                    <Textarea
                                        placeholder="Digite sua mensagem..."
                                        value={newMessage}
                                        onChange={e => setNewMessage(e.target.value)}
                                        onPaste={e => {
                                            // Preservar quebras de linha ao colar
                                            const pastedText = e.clipboardData.getData('text');
                                            if (pastedText.includes('\n')) {
                                                e.preventDefault();
                                                setNewMessage(prev => prev + pastedText);
                                            }
                                        }}
                                        className="flex-1 min-h-[60px] max-h-[120px] resize-none"
                                        disabled={sending}
                                        rows={2}
                                    />
                                    <Button type="submit" size="icon" disabled={sending || !newMessage.trim()}>
                                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    </Button>
                                </form>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground space-y-4">
                            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                                <MessageSquare className="h-10 w-10" />
                            </div>
                            <div className="text-center">
                                <h3 className="text-lg font-medium">Selecione uma conversa</h3>
                                <p className="text-sm">Inicie o chat escolhendo um número ao lado</p>
                            </div>
                        </div>
                    )}
                </Card>
            </div>

            <Dialog open={isNewChatOpen} onOpenChange={setIsNewChatOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Iniciar Nova Conversa</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Modo de Envio</label>
                            <Select value={newChatMode} onValueChange={(value: 'single' | 'broadcast') => {
                                setNewChatMode(value);
                                setSelectedConversationForNewChat('');
                                setNewChatPhone('');
                            }}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="single">Enviar para um destinatário</SelectItem>
                                    <SelectItem value="broadcast">Enviar para todos (Broadcast)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        
                        {newChatMode === 'single' && (
                            <>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Escolher da lista ou digitar número</label>
                                    <Select value={selectedConversationForNewChat} onValueChange={(value) => {
                                        setSelectedConversationForNewChat(value);
                                        setNewChatPhone(value);
                                    }}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Escolher conversa existente ou digitar número abaixo" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {conversations.map(conv => (
                                                <SelectItem key={conv.phone} value={conv.phone}>
                                                    {conv.user_name || conv.phone} {conv.company_name && `- ${conv.company_name}`}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Ou digite o número de telefone</label>
                                    <Input
                                        placeholder="25884xxxxxxx"
                                        value={newChatPhone}
                                        onChange={e => {
                                            setNewChatPhone(e.target.value);
                                            setSelectedConversationForNewChat('');
                                        }}
                                    />
                                </div>
                            </>
                        )}
                        
                        {newChatMode === 'broadcast' && (
                            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                                    <strong>Atenção:</strong> Esta mensagem será enviada para todas as conversas existentes ({conversations.length} destinatários).
                                </p>
                            </div>
                        )}
                        
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Mensagem {newChatMode === 'broadcast' ? '(será enviada para todos)' : 'Inicial'}</label>
                            <Textarea
                                placeholder="Olá..."
                                value={newChatMessage}
                                onChange={e => setNewChatMessage(e.target.value)}
                                onPaste={e => {
                                    // Preservar quebras de linha ao colar
                                    const pastedText = e.clipboardData.getData('text');
                                    if (pastedText.includes('\n')) {
                                        e.preventDefault();
                                        setNewChatMessage(prev => prev + pastedText);
                                    }
                                }}
                                rows={6}
                                className="min-h-[120px]"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => {
                            setIsNewChatOpen(false);
                            setNewChatPhone('');
                            setNewChatMessage('');
                            setSelectedConversationForNewChat('');
                            setNewChatMode('single');
                        }}>Cancelar</Button>
                        <Button onClick={handleStartNewChat} disabled={sending || !newChatMessage.trim() || (newChatMode === 'single' && !newChatPhone.trim())}>
                            {sending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                            {newChatMode === 'broadcast' ? `Enviar para ${conversations.length} destinatários` : 'Enviar'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
