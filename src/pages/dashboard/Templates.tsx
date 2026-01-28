import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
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
  Code,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { RichTextEditor } from '@/components/ui/RichTextEditor';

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

export default function Templates() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('approval_request');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    content: '',
    channel: 'email' as 'email' | 'whatsapp',
    category: 'boas-vindas',
  });

  const templateCategories = [
    { id: 'approval_request', name: 'Solicitação de Aprovação', icon: UserCheck, description: 'Templates para aprovação de visitantes' },
    { id: 'visitor_approved', name: 'Visita Aprovada', icon: CheckCircle, description: 'Templates quando visita é aprovada' },
    { id: 'visitor_rejected', name: 'Visita Rejeitada', icon: XCircle, description: 'Templates quando visita é rejeitada' },
    { id: 'new_visitor', name: 'Novo Visitante', icon: Hand, description: 'Templates para novos registos de visitante' },
    { id: 'admin_notification', name: 'Notificação Admin', icon: AlertTriangle, description: 'Alertas para administradores' },
    { id: 'check_in', name: 'Check-in', icon: UserCheck, description: 'Notificações de entrada' },
    { id: 'check_in_dept', name: 'Check-in Departamento', icon: UserCheck, description: 'Notificações de check-in por departamento' },
    { id: 'check_in_company', name: 'Check-in Empresa', icon: UserCheck, description: 'Alertas de check-in para empresa' },
    { id: 'check_out', name: 'Check-out', icon: LogOut, description: 'Notificações de saída' },
    { id: 'check-out', name: 'Check-out (Legacy)', icon: LogOut, description: 'Notificações de saída (formato antigo)' },
    { id: 'boas-vindas', name: t('templates.categories.boas-vindas.name'), icon: Hand, description: t('templates.categories.boas-vindas.description') },
    { id: 'agendamentos', name: t('templates.categories.agendamentos.name'), icon: Calendar, description: t('templates.categories.agendamentos.description') },
    { id: 'sala-espera', name: t('templates.categories.sala-espera.name'), icon: Clock, description: t('templates.categories.sala-espera.description') },
    { id: 'seguranca', name: t('templates.categories.seguranca.name'), icon: AlertTriangle, description: t('templates.categories.seguranca.description') },
    { id: 'avaliacao', name: t('templates.categories.avaliacao.name'), icon: Star, description: t('templates.categories.avaliacao.description') },
    { id: 'follow-up', name: t('templates.categories.follow-up.name'), icon: Phone, description: t('templates.categories.follow-up.description') },
    { id: 'ocasioes-especiais', name: t('templates.categories.ocasioes-especiais.name'), icon: Gift, description: t('templates.categories.ocasioes-especiais.description') },
    { id: 'emergencia', name: t('templates.categories.emergencia.name'), icon: AlertTriangle, description: t('templates.categories.emergencia.description') },
    { id: 'visitor', name: 'Visitante', icon: UserCheck, description: 'Templates gerais de visitante' },
    { id: 'notificacao', name: 'Notificação', icon: AlertTriangle, description: 'Notificações gerais' },
  ];

  const availableVariables = [
    { key: '{visitor_name}', label: t('templates.variableLabels.visitorName'), example: 'João Silva' },
    { key: '{company_name}', label: t('templates.variableLabels.companyName'), example: 'Empresa XYZ' },
    { key: '{department_name}', label: t('templates.variableLabels.departmentName'), example: 'Recursos Humanos' },
    { key: '{manager_name}', label: t('templates.variableLabels.managerName'), example: 'Maria Santos' },
    { key: '{visit_date}', label: t('templates.variableLabels.visitDate'), example: '27/12/2025' },
    { key: '{visit_time}', label: t('templates.variableLabels.visitTime'), example: '14:30' },
    { key: '{visitor_code}', label: t('templates.variableLabels.visitorCode'), example: 'VIS-12345' },
  ];

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('company_id, companies(logo_url)')
        .eq('id', user.id)
        .maybeSingle();

      if (data?.company_id) {
        setCompanyId(data.company_id);
        // @ts-ignore
        setCompanyLogo(data.companies?.logo_url);
      }
    }
    fetchProfile();
  }, [user]);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      // Buscar templates globais OU específicos da empresa (mesma lógica da função send-visitor-notifications)
      // Templates globais (company_id = NULL) são usados por todas as empresas
      // Templates específicos (company_id = companyId) sobrescrevem os globais para essa empresa
      const { data, error } = await supabase
        .from('message_templates')
        .select('*')
        .or(companyId ? `company_id.eq.${companyId},company_id.is.null` : 'company_id.is.null')
        .eq('is_active', true)
        .order('company_id', { ascending: true, nullsFirst: false }) // Templates específicos primeiro
        .order('name', { ascending: true });

      if (!error && data) {
        // Remover duplicados: se há template específico da empresa, remover o global equivalente
        const uniqueTemplates = new Map<string, Template>();
        data.forEach(template => {
          const key = `${template.name}_${template.channel}`;
          // Priorizar templates específicos da empresa sobre globais
          if (!uniqueTemplates.has(key) || template.company_id === companyId) {
            uniqueTemplates.set(key, template);
          }
        });
        setTemplates(Array.from(uniqueTemplates.values()));
      }
    } catch (err) {
      console.error('Error fetching templates:', err);
      toast({ title: t('common.error'), description: 'Erro ao carregar templates', variant: 'destructive' });
    }
    setLoading(false);
  };

  useEffect(() => {
    // Aguardar companyId ser definido antes de buscar templates
    if (companyId || companyId === null) { // null também é válido (sem empresa)
      fetchTemplates();
    }
  }, [companyId]);

  const handleSaveTemplate = async () => {
    if (!companyId) {
      toast({ title: t('common.error'), description: 'Empresa não encontrada', variant: 'destructive' });
      return;
    }

    // Bloquear edição de templates globais - apenas super admin pode editar
    if (editingTemplate && editingTemplate.company_id === null) {
      toast({ 
        title: 'Edição bloqueada', 
        description: 'Templates globais não podem ser editados aqui. Apenas Super Admin pode editar templates globais. Você pode criar um template específico baseado no global.', 
        variant: 'destructive' 
      });
      return;
    }

    const payload = {
      name: formData.name,
      subject: formData.subject || null,
      content: formData.content,
      channel: formData.channel,
      category: formData.category,
      updated_at: new Date().toISOString(),
    };

    if (editingTemplate) {
      // Apenas atualizar se for template específico da empresa
      if (editingTemplate.company_id !== companyId) {
        toast({ 
          title: 'Erro', 
          description: 'Você não tem permissão para editar este template', 
          variant: 'destructive' 
        });
        return;
      }

      const { error } = await supabase
        .from('message_templates')
        .update(payload)
        .eq('id', editingTemplate.id)
        .eq('company_id', companyId); // Garantir que só atualiza templates da própria empresa

      if (error) {
        toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
      } else {
        toast({ title: t('templates.messages.successUpdate') });
        fetchTemplates();
        setIsDialogOpen(false);
        resetForm();
      }
    } else {
      // Criar novo template específico da empresa (nunca global)
      const { error } = await supabase.from('message_templates').insert([{
        ...payload,
        company_id: companyId, // Sempre específico da empresa
        is_default: false,
        is_active: true,
      }]);

      if (error) {
        toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
      } else {
        toast({ title: t('templates.messages.successCreate') });
        fetchTemplates();
        setIsDialogOpen(false);
        resetForm();
      }
    }
  };

  const resetForm = () => {
    setFormData({ name: '', subject: '', content: '', channel: 'email', category: selectedCategory });
    setEditingTemplate(null);
  };

  const handleDeleteTemplate = async (id: string) => {
    const { error } = await supabase.from('message_templates').delete().eq('id', id);
    if (!error) {
      toast({ title: t('templates.messages.successDelete') });
      fetchTemplates();
    }
  };

  const openEditDialog = (template: Template) => {
    // Se tentar editar template global, criar cópia específica da empresa ao invés de editar o global
    if (template.company_id === null) {
      toast({ 
        title: 'Template Global', 
        description: 'Este é um template global. Você pode criar uma versão personalizada específica da sua empresa baseada nele.', 
        variant: 'default'
      });
      // Criar cópia editável (não editar o global)
      setEditingTemplate(null); // Não está editando, está criando uma cópia
      setFormData({
        name: `${template.name} (Personalizado)`, // Nome diferente para identificar como cópia
        subject: template.subject || '',
        content: template.content,
        channel: template.channel,
        category: template.category,
      });
    } else {
      // Editar template específico da empresa normalmente
      setEditingTemplate(template);
      setFormData({
        name: template.name,
        subject: template.subject || '',
        content: template.content,
        channel: template.channel,
        category: template.category,
      });
    }
    setIsDialogOpen(true);
  };

  const replaceVariables = (content: string): string => {
    let result = content;
    availableVariables.forEach(v => {
      result = result.replace(new RegExp(v.key.replace(/[{}]/g, '\\$&'), 'g'), v.example);
    });
    return result;
  };

  const renderTemplateCard = (template: Template) => (
    <Card key={template.id} className="border-border/50 hover:border-primary/50 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="font-semibold truncate">{template.name}</h3>
              {template.company_id === null && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> GLOBAL
                </span>
              )}
              {template.company_id === companyId && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 flex items-center gap-1">
                  <Code className="h-3 w-3" /> ESPECÍFICO
                </span>
              )}
              {template.is_default && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 flex items-center gap-1">
                  <Star className="h-3 w-3" /> PADRÃO
                </span>
              )}
            </div>
            {template.subject && (
              <p className="text-xs text-muted-foreground mb-1 line-clamp-1 italic">
                {template.subject}
              </p>
            )}
            <div className="text-sm text-muted-foreground line-clamp-3">
              {template.channel === 'whatsapp' 
                ? template.content.replace(/\\n/g, '\n').replace(/<[^>]*>/g, '')
                : template.content.replace(/<[^>]*>/g, '')
              }
            </div>
          </div>
          <div className="flex gap-1 shrink-0">
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setPreviewTemplate(template); setIsPreviewOpen(true); }}>
              <Eye className="h-4 w-4" />
            </Button>
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-8 w-8" 
              onClick={() => openEditDialog(template)}
              title={template.company_id === null ? "Criar cópia personalizada (template global não pode ser editado)" : "Editar template"}
            >
              <Edit className="h-4 w-4" />
            </Button>
            {/* Só permitir deletar templates específicos da empresa, não os globais */}
            {template.company_id === companyId && !template.is_default && (
              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => handleDeleteTemplate(template.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            {template.company_id === null && (
              <span className="text-[9px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded">
                Apenas Super Admin pode editar
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card >
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('templates.title')}</h1>
          <p className="text-muted-foreground">{t('templates.subtitle')}</p>
        </div>
        <Button onClick={() => { setEditingTemplate(null); setFormData({ name: '', subject: '', content: '', channel: 'email', category: selectedCategory }); setIsDialogOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> {t('templates.newTemplate')}
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {templateCategories.map(cat => (
          <Button
            key={cat.id}
            variant={selectedCategory === cat.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory(cat.id)}
            className="flex-shrink-0"
          >
            <cat.icon className="mr-2 h-4 w-4" />
            {cat.name}
          </Button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Email Group */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b">
            <Mail className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Email Templates</h2>
          </div>
          <div className="grid gap-4">
            {loading ? <div className="h-32 bg-muted animate-pulse rounded-lg" /> :
              templates.filter(t => t.channel === 'email' && t.category === selectedCategory).length > 0 ?
                templates.filter(t => t.channel === 'email' && t.category === selectedCategory).map(renderTemplateCard) :
                <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">Nenhum template de email</div>
            }
          </div>
        </section>

        {/* WhatsApp Group */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b">
            <MessageSquare className="h-5 w-5 text-green-600" />
            <h2 className="text-xl font-semibold">WhatsApp Templates</h2>
          </div>
          <div className="grid gap-4">
            {loading ? <div className="h-32 bg-muted animate-pulse rounded-lg" /> :
              templates.filter(t => t.channel === 'whatsapp' && t.category === selectedCategory).length > 0 ?
                templates.filter(t => t.channel === 'whatsapp' && t.category === selectedCategory).map(renderTemplateCard) :
                <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">Nenhum template de WhatsApp</div>
            }
          </div>
        </section>
      </div>

      {/* Edit/Create Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? t('templates.editTemplate') : t('templates.createTemplate')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('common.channel')}</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={formData.channel === 'email' ? 'default' : 'outline'}
                    className="flex-1"
                    onClick={() => setFormData({ ...formData, channel: 'email' })}
                  >
                    <Mail className="mr-2 h-4 w-4" /> Email
                  </Button>
                  <Button
                    type="button"
                    variant={formData.channel === 'whatsapp' ? 'default' : 'outline'}
                    className="flex-1"
                    onClick={() => setFormData({ ...formData, channel: 'whatsapp' })}
                  >
                    <MessageSquare className="mr-2 h-4 w-4" /> WhatsApp
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t('templates.category')}</Label>
                <select
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                >
                  {templateCategories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t('templates.templateName')}</Label>
              <Input
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex: Confirmação de Entrada"
              />
            </div>

            {formData.channel === 'email' && (
              <div className="space-y-2">
                <Label>Assunto do Email</Label>
                <Input
                  value={formData.subject}
                  onChange={e => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="Ex: Olá {visitor_name}, bem-vindo!"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Conteúdo da Mensagem</Label>
              <RichTextEditor
                value={formData.content}
                onChange={(html) => setFormData({ ...formData, content: html })}
              />
            </div>

            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs font-medium text-muted-foreground mb-2">Variáveis (Clique para inserir):</p>
              <div className="flex flex-wrap gap-2">
                {availableVariables.map(v => (
                  <Button
                    key={v.key}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 text-[10px]"
                    onClick={() => {
                      setFormData({ ...formData, content: formData.content + v.key });
                    }}
                  >
                    {v.key}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>{t('common.cancel')}</Button>
              <Button onClick={handleSaveTemplate}>{t('common.save')}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" /> Preview: {previewTemplate?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {previewTemplate && (
              previewTemplate.channel === 'email' ? (
                <div className="border rounded-lg overflow-hidden bg-white">
                  <div className="bg-primary p-6 text-center text-white">
                    {companyLogo && <img src={companyLogo} className="h-10 mx-auto mb-4 bg-white p-1 rounded" alt="Logo" />}
                    <h2 className="text-xl font-bold">Notificação PortaControl</h2>
                  </div>
                  <div className="p-8 prose prose-sm max-w-none prose-primary" dangerouslySetInnerHTML={{ __html: replaceVariables(previewTemplate.content) }} />
                  <div className="p-4 bg-muted text-center text-[10px] text-muted-foreground border-t">
                    Powered by PortaControl
                  </div>
                </div>
              ) : (
                <div className="bg-[#e5ddd5] p-6 rounded-lg font-sans">
                  <div className="bg-[#dcf8c6] p-4 rounded-lg shadow-sm max-w-[85%] ml-auto relative">
                    {/* Substituir \n por quebras reais no preview WhatsApp */}
                    <div className="text-sm text-gray-800 whitespace-pre-wrap">
                      {replaceVariables(previewTemplate.content).replace(/\\n/g, '\n')}
                    </div>
                    <div className="text-[10px] text-gray-500 text-right mt-1">{new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })} ✓✓</div>
                  </div>
                </div>
              )
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
