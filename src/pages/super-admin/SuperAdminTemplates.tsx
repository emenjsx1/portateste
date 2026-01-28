import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
    Plus,
    Search,
    Mail,
    MessageSquare,
    Eye,
    Edit,
    Trash2,
    Sparkles,
    Hand,
    UserCheck,
    LogOut,
    Calendar,
    Clock,
    Star,
    Phone,
    Gift,
    AlertTriangle,
    Globe,
    User,
    Hash,
    LogIn,
    FileType
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Template {
    id: string;
    name: string;
    subject: string | null;
    content: string;
    channel: 'email' | 'whatsapp';
    category: string;
    is_default: boolean;
    is_active: boolean;
    company_id: string | null;
    updated_at: string;
}

export default function SuperAdminTemplates() {
    const { t } = useTranslation();
    const { toast } = useToast();
    const [templates, setTemplates] = useState<Template[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('boas-vindas');
    const [selectedChannel, setSelectedChannel] = useState<'email' | 'whatsapp'>('email');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
    const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);

    // No companyId needed, we are editing GLOBAL templates (company_id is NULL)

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [lastFocusedField, setLastFocusedField] = useState<'subject' | 'content'>('content');
    const [formData, setFormData] = useState({
        name: '',
        subject: '',
        content: '',
        channel: 'email' as 'email' | 'whatsapp',
        category: 'boas-vindas',
        is_active: true
    });

    const templateCategories = [
        { id: 'boas-vindas', name: 'Boas-vindas', icon: Hand, description: 'Mensagens de boas-vindas' },
        { id: 'check-in', name: 'Check-in', icon: UserCheck, description: 'Notificações de entrada' },
        { id: 'check-out', name: 'Check-out', icon: LogOut, description: 'Notificações de saída' },
        { id: 'agendamentos', name: 'Agendamentos', icon: Calendar, description: 'Confirmação de visitas' },
        { id: 'sala-espera', name: 'Sala de Espera', icon: Clock, description: 'Avisos da recepção' },
        { id: 'seguranca', name: 'Segurança', icon: AlertTriangle, description: 'Instruções de segurança' },
        { id: 'avaliacao', name: 'Avaliação', icon: Star, description: 'Solicitação de feedback' },
        { id: 'follow-up', name: 'Follow-up', icon: Phone, description: 'Acompanhamento pós-visita' },
        { id: 'ocasioes-especiais', name: 'Ocasiões Especiais', icon: Gift, description: 'Convites e avisos' },
        { id: 'emergencia', name: 'Emergência', icon: AlertTriangle, description: 'Alertas críticos' },
    ];

    // Variáveis disponíveis (mesmas do sistema)
    const availableVariables = [
        { key: '{visitor_name}', label: 'Visitante', icon: User, example: 'João Silva' },
        { key: '{visitor_email}', label: 'Email Visitante', icon: Mail, example: 'joao@exemplo.com' },
        { key: '{company_name}', label: 'Empresa', icon: Globe, example: 'PortaControl Inc' },
        { key: '{company_slug}', label: 'Slug Empresa', icon: Hash, example: 'portacontrol' },
        { key: '{department_name}', label: 'Departamento', icon: FileType, example: 'Recursos Humanos' },
        { key: '{manager_name}', label: 'Anfitrião', icon: UserCheck, example: 'Maria Santos' },
        { key: '{visit_date}', label: 'Data', icon: Calendar, example: '27/12/2025' },
        { key: '{visit_time}', label: 'Hora Entrada', icon: Clock, example: '14:30' },
        { key: '{checkin_time}', label: 'Check-in Real', icon: LogIn, example: '14:35' },
        { key: '{checkout_time}', label: 'Check-out Real', icon: LogOut, example: '17:45' },
        { key: '{visitor_code}', label: 'Código', icon: Hash, example: 'VIS-12345' },
    ];

    const fetchTemplates = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('message_templates')
            .select('*')
            .is('company_id', null) // Fetch only GLOBAL templates
            .order('name');

        if (!error && data) {
            setTemplates(data as Template[]);
        } else if (error) {
            console.error("Error fetching templates:", error);
            toast({ title: "Erro", description: "Falha ao carregar templates globais", variant: 'destructive' });
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchTemplates();
    }, []);

    const filteredTemplates = templates.filter(t =>
        t.channel === selectedChannel &&
        t.category === selectedCategory &&
        (searchQuery === '' || t.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // Pagination Logic
    const totalPages = Math.ceil(filteredTemplates.length / itemsPerPage);
    const paginatedTemplates = filteredTemplates.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedChannel, selectedCategory, searchQuery]);

    const emailCount = templates.filter(t => t.channel === 'email').length;
    const whatsappCount = templates.filter(t => t.channel === 'whatsapp').length;

    const replaceVariables = (content: string): string => {
        let result = content;
        availableVariables.forEach(v => {
            result = result.replace(new RegExp(v.key.replace(/[{}]/g, '\\$&'), 'g'), v.example);
        });
        return result;
    };

    const handleSaveTemplate = async () => {
        if (editingTemplate) {
            const { error } = await supabase
                .from('message_templates')
                .update({
                    name: formData.name,
                    subject: formData.subject || null,
                    content: formData.content,
                    channel: formData.channel,
                    category: formData.category,
                    is_active: formData.is_active,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', editingTemplate.id);

            if (error) {
                toast({ title: t('common.error'), description: "Erro ao atualizar template", variant: 'destructive' });
            } else {
                toast({ title: "Template atualizado com sucesso" });
                fetchTemplates();
            }
        } else {
            const { error } = await supabase.from('message_templates').insert([{
                name: formData.name,
                subject: formData.subject || null,
                content: formData.content,
                channel: formData.channel,
                category: formData.category,
                company_id: null, // GLOBAL TEMPLATE
                is_default: true, // Always default if global
                is_active: formData.is_active,
            }]);

            if (error) {
                toast({ title: t('common.error'), description: "Erro ao criar template", variant: 'destructive' });
            } else {
                toast({ title: "Template criado com sucesso" });
                fetchTemplates();
            }
        }
        setIsDialogOpen(false);
        resetForm();
    };

    const handleDeleteTemplate = async (id: string) => {
        if (!confirm("Tem certeza? Isso afetará todas as empresas que usam este template padrão.")) return;

        const { error } = await supabase.from('message_templates').delete().eq('id', id);
        if (error) {
            toast({ title: t('common.error'), description: "Erro ao excluir template", variant: 'destructive' });
        } else {
            toast({ title: "Template excluído com sucesso" });
            fetchTemplates();
        }
    };

    const resetForm = () => {
        setFormData({ name: '', subject: '', content: '', channel: 'email', category: 'boas-vindas', is_active: true });
        setEditingTemplate(null);
    };

    const openEditDialog = (template: Template) => {
        setEditingTemplate(template);
        setFormData({
            name: template.name,
            subject: template.subject || '',
            content: template.content,
            channel: template.channel,
            category: template.category,
            is_active: template.is_active
        });
        setIsDialogOpen(true);
    };

    const openPreview = (template: Template) => {
        setPreviewTemplate(template);
        setIsPreviewOpen(true);
    };

    // Gerar HTML bonito para preview de email (Simplificado para SA)
    const generateEmailPreviewHtml = (template: Template) => {
        const content = replaceVariables(template.content);
        const subject = replaceVariables(template.subject || '');

        return `
      <div style="font-family: sans-serif; padding: 20px; border: 1px solid #ccc; border-radius: 8px;">
        <h3 style="margin-top: 0;">Assunto: ${subject}</h3>
        <hr />
        <div style="white-space: pre-wrap;">${content}</div>
      </div>
    `;
    };

    const generateWhatsAppPreview = (template: Template) => {
        const content = replaceVariables(template.content);
        return (
            <div className="bg-[#e5ddd5] p-4 rounded-lg min-h-[300px]">
                <div className="max-w-[80%] bg-[#dcf8c6] rounded-lg p-3 shadow-sm ml-auto">
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{content}</p>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <Globe className="h-6 w-6 text-primary" />
                        Templates Globais
                    </h1>
                    <p className="text-muted-foreground">Gerencie os templates padrão disponíveis para todas as empresas.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
                        <DialogTrigger asChild>
                            <Button className="shadow-lg">
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Template Global
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                                <DialogTitle>{editingTemplate ? 'Editar Template Global' : 'Criar Template Global'}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>{t('common.channel')}</Label>
                                        <select
                                            className="w-full h-10 px-3 rounded-md border border-input bg-background"
                                            value={formData.channel}
                                            onChange={e => setFormData({ ...formData, channel: e.target.value as 'email' | 'whatsapp' })}
                                        >
                                            <option value="email">Email</option>
                                            <option value="whatsapp">WhatsApp</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label>{t('templates.category')}</Label>
                                        <select
                                            className="w-full h-10 px-3 rounded-md border border-input bg-background"
                                            value={formData.category}
                                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                                        >
                                            {templateCategories.map(cat => (
                                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <Label>{t('templates.templateName')}</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ex: Confirmação de Check-in"
                                    />
                                </div>
                                {formData.channel === 'email' && (
                                    <div>
                                        <Label>{t('templates.previewTitle.emailSubject')}</Label>
                                        <Input
                                            value={formData.subject}
                                            onFocus={() => setLastFocusedField('subject')}
                                            onChange={e => setFormData({ ...formData, subject: e.target.value })}
                                            placeholder="Ex: Bem-vindo!"
                                        />
                                    </div>
                                )}
                                <div>
                                    <Label>{t('templates.content')}</Label>
                                    <Textarea
                                        value={formData.content}
                                        onFocus={() => setLastFocusedField('content')}
                                        onChange={e => setFormData({ ...formData, content: e.target.value })}
                                        placeholder="Conteúdo da mensagem..."
                                        rows={8}
                                    />
                                </div>

                                <div className="bg-muted/50 rounded-lg p-4 border border-border/50">
                                    <div className="flex items-center justify-between mb-3">
                                        <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                                            <Sparkles className="h-4 w-4 text-primary" />
                                            Variáveis Disponíveis
                                        </p>
                                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold bg-muted px-2 py-0.5 rounded">
                                            Clicar para Inserir no {lastFocusedField === 'subject' ? 'Assunto' : 'Corpo'}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                        {availableVariables.map(v => {
                                            const Icon = v.icon;
                                            return (
                                                <button
                                                    key={v.key}
                                                    type="button"
                                                    onClick={() => {
                                                        if (lastFocusedField === 'subject') {
                                                            setFormData({ ...formData, subject: (formData.subject || '') + v.key });
                                                        } else {
                                                            setFormData({ ...formData, content: (formData.content || '') + v.key });
                                                        }
                                                    }}
                                                    className="flex items-center gap-2 text-xs px-3 py-2 rounded-md bg-background border hover:border-primary hover:text-primary transition-all text-left shadow-sm"
                                                >
                                                    <Icon className="h-3 w-3 opacity-70" />
                                                    <span className="truncate">{v.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <Button onClick={handleSaveTemplate} className="w-full">
                                    {editingTemplate ? t('common.save') : t('templates.createTemplate')}
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Horizontal Categories Filter */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {templateCategories.map(category => {
                    const Icon = category.icon;
                    const isActive = selectedCategory === category.id;
                    const count = templates.filter(t => t.category === category.id).length;

                    return (
                        <Button
                            key={category.id}
                            variant={isActive ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setSelectedCategory(category.id)}
                            className={cn(
                                "flex-shrink-0 gap-2 h-9 rounded-full",
                                isActive ? "bg-primary text-primary-foreground shadow-md" : "bg-background"
                            )}
                        >
                            <Icon className="h-4 w-4" />
                            {category.name}
                            <span className={cn(
                                "ml-1 text-[10px] px-1.5 py-0.5 rounded-full",
                                isActive ? "bg-white/20" : "bg-muted text-muted-foreground"
                            )}>
                                {count}
                            </span>
                        </Button>
                    );
                })}
            </div>

            <div className="grid md:grid-cols-2 gap-8">
                {/* Email Column */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <Mail className="h-5 w-5 text-primary" />
                            Email
                        </h2>
                        <span className="text-xs font-medium text-muted-foreground">
                            {templates.filter(t => t.channel === 'email' && t.category === selectedCategory).length} templates
                        </span>
                    </div>

                    <div className="space-y-4">
                        {loading ? (
                            <div className="text-center py-10 opacity-50 italic">Carregando...</div>
                        ) : templates.filter(t => t.channel === 'email' && t.category === selectedCategory).length > 0 ? (
                            templates.filter(t => t.channel === 'email' && t.category === selectedCategory).map(template => (
                                <Card key={template.id} className="border-border/50 hover:shadow-md transition-shadow group">
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-semibold text-base">{template.name}</h3>
                                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold uppercase tracking-wider">Global</span>
                                                </div>
                                                {template.subject && (
                                                    <p className="text-xs text-muted-foreground mt-1 font-mono bg-muted/30 p-1 rounded border">
                                                        <span className="text-primary mr-1">@</span>{template.subject}
                                                    </p>
                                                )}
                                                <p className="text-sm text-muted-foreground mt-2 line-clamp-3 leading-relaxed">
                                                    {template.content}
                                                </p>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <Button size="icon" variant="ghost" onClick={() => openPreview(template)} className="h-8 w-8">
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" onClick={() => openEditDialog(template)} className="h-8 w-8">
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" onClick={() => handleDeleteTemplate(template.id)} className="h-8 w-8 text-destructive hover:bg-destructive/10">
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed">
                                <Mail className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                                <p className="text-sm text-muted-foreground">Nenhum template de email.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* WhatsApp Column */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                        <h2 className="text-xl font-bold flex items-center gap-2 text-green-600">
                            <MessageSquare className="h-5 w-5" />
                            WhatsApp
                        </h2>
                        <span className="text-xs font-medium text-muted-foreground">
                            {templates.filter(t => t.channel === 'whatsapp' && t.category === selectedCategory).length} templates
                        </span>
                    </div>

                    <div className="space-y-4">
                        {loading ? (
                            <div className="text-center py-10 opacity-50 italic">Carregando...</div>
                        ) : templates.filter(t => t.channel === 'whatsapp' && t.category === selectedCategory).length > 0 ? (
                            templates.filter(t => t.channel === 'whatsapp' && t.category === selectedCategory).map(template => (
                                <Card key={template.id} className="border-border/50 hover:shadow-md transition-shadow group border-l-4 border-l-green-500">
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-semibold text-base">{template.name}</h3>
                                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold uppercase tracking-wider">Global</span>
                                                </div>
                                                <p className="text-sm text-muted-foreground mt-3 line-clamp-3 leading-relaxed italic bg-green-50 dark:bg-green-900/10 p-2 rounded-lg border border-green-100 dark:border-green-900/20">
                                                    "{template.content}"
                                                </p>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <Button size="icon" variant="ghost" onClick={() => openPreview(template)} className="h-8 w-8">
                                                    <Eye className="h-4 w-4 text-green-600" />
                                                </Button>
                                                <Button size="icon" variant="ghost" onClick={() => openEditDialog(template)} className="h-8 w-8">
                                                    <Edit className="h-4 w-4 text-green-600" />
                                                </Button>
                                                <Button size="icon" variant="ghost" onClick={() => handleDeleteTemplate(template.id)} className="h-8 w-8 text-destructive hover:bg-destructive/10">
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed">
                                <MessageSquare className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                                <p className="text-sm text-muted-foreground">Nenhum template de WhatsApp.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
                    <DialogHeader>
                        <DialogTitle>Preview: {previewTemplate?.name}</DialogTitle>
                    </DialogHeader>
                    {previewTemplate && (
                        <div className="space-y-4">
                            {previewTemplate.channel === 'email' ? (
                                <div dangerouslySetInnerHTML={{ __html: generateEmailPreviewHtml(previewTemplate) }} />
                            ) : (
                                generateWhatsAppPreview(previewTemplate)
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div >
    );
}
