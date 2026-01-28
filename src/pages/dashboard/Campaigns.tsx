import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { Plus, Search, MessageSquare, Mail, Send, Clock, CheckCircle2, Eye, Trash2, Users, Loader2, Lock, Edit, FileText } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { UpgradeModal } from '@/components/modals/UpgradeModal';

interface Visitor {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  status: string | null;
  company_name?: string | null;
  check_in_at?: string | null;
  check_out_at?: string | null;
  created_at?: string;
  qr_code?: string | null;
  departments?: { name: string } | null;
  managers?: { name: string } | null;
}

interface Campaign {
  id: string;
  title: string;
  subject: string | null;
  content: string | null;
  channel: string;
  status: string;
  created_at: string;
  sent_at: string | null;
  total_sent: number | null;
  total_delivered: number | null;
  total_read: number | null;
}

export default function Campaigns() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { canUseEmailCampaigns, isBlocked, plan } = usePlanLimits();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSendDialogOpen, setIsSendDialogOpen] = useState(false);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewCampaign, setPreviewCampaign] = useState<Campaign | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientFilter, setRecipientFilter] = useState('all');
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ title: '', subject: '', content: '', channel: 'email', attachments: [] as any[] });
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [editorMode, setEditorMode] = useState<'visual' | 'source'>('visual');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const { toast } = useToast();
  const [companyData, setCompanyData] = useState<any>(null);

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      const { data: profile } = await supabase.from('profiles').select('company_id').eq('id', user.id).maybeSingle();
      if (profile?.company_id) {
        setCompanyId(profile.company_id);
        // Fetch company data for keywords
        const { data: company } = await supabase.from('companies').select('name').eq('id', profile.company_id).maybeSingle();
        if (company) setCompanyData(company);
      }
    }
    fetchProfile();
  }, [user]);

  const fetchData = async () => {
    const [cRes, vRes, tRes] = await Promise.all([
      supabase.from('campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('visitors').select('id, full_name, email, phone, status, company_name, check_in_at, check_out_at, created_at, qr_code, departments(name), managers(name)'),
      supabase.from('message_templates').select('*').eq('is_active', true)
    ]);
    if (!cRes.error) setCampaigns(cRes.data || []);
    if (!vRes.error) setVisitors(vRes.data || []);
    if (!tRes.error) setTemplates(tRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // Reset form when dialog closes
  useEffect(() => {
    if (!isDialogOpen) {
      setEditingCampaign(null);
      setForm({ title: '', subject: '', content: '', channel: 'email', attachments: [] });
    }
  }, [isDialogOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast({ title: t('common.error'), description: t('common.error'), variant: 'destructive' });
      return;
    }

    if (editingCampaign) {
      // Update existing campaign
      const { error } = await supabase
        .from('campaigns')
        .update({ 
          title: form.title, 
          subject: form.subject, 
          content: form.content, 
          channel: form.channel,
          attachments: form.attachments,
          status: 'draft' // Reset to draft when editing
        })
        .eq('id', editingCampaign.id);
      
      if (error) {
        toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
      } else {
        toast({ title: t('common.success'), description: t('campaigns.updateSuccess') || 'Campanha atualizada com sucesso' });
        setIsDialogOpen(false);
        setEditingCampaign(null);
        setForm({ title: '', subject: '', content: '', channel: 'email', attachments: [] });
        fetchData();
      }
    } else {
      // Create new campaign
      const { error } = await supabase.from('campaigns').insert([{ ...form, company_id: companyId, created_by: user?.id, status: 'draft' }]);
      if (error) {
        toast({ title: t('common.error'), description: t('common.error'), variant: 'destructive' });
      } else {
        toast({ title: t('common.success'), description: t('campaigns.createSuccess') });
        setIsDialogOpen(false);
        setForm({ title: '', subject: '', content: '', channel: 'email', attachments: [] });
        fetchData();
      }
    }
  };

  const openEditDialog = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setForm({
      title: campaign.title,
      subject: campaign.subject || '',
      content: campaign.content || '',
      channel: campaign.channel,
      attachments: (campaign as any).attachments || []
    });
    setIsDialogOpen(true);
  };

  const openPreviewDialog = (campaign: Campaign) => {
    setPreviewCampaign(campaign);
    setIsPreviewDialogOpen(true);
  };

  const resendCampaign = (campaign: Campaign) => {
    // Reset campaign status to draft and open send dialog
    setSelectedCampaign(campaign);
    setSelectedRecipients([]);
    setRecipientFilter('all');
    setIsSendDialogOpen(true);
  };

  const openSendDialog = (campaign: Campaign) => {
    setSelectedCampaign(campaign);
    setSelectedRecipients([]);
    setRecipientFilter('all');
    setIsSendDialogOpen(true);
  };

  const getFilteredRecipients = () => {
    return visitors.filter(v => {
      const hasContact = selectedCampaign?.channel === 'whatsapp' ? v.phone : v.email;
      if (!hasContact) return false;
      if (recipientFilter === 'pending') return v.status === 'pending';
      if (recipientFilter === 'checked_in') return v.status === 'checked_in';
      if (recipientFilter === 'checked_out') return v.status === 'checked_out';
      return true;
    });
  };

  const toggleRecipient = (id: string) => {
    setSelectedRecipients(prev =>
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    const filtered = getFilteredRecipients();
    setSelectedRecipients(filtered.map(v => v.id));
  };

  // Function to convert HTML to plain text (for WhatsApp)
  const htmlToPlainText = (html: string): string => {
    if (!html) return '';
    
    // Create a temporary DOM element to parse HTML
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    // Convert common HTML tags to WhatsApp-friendly format
    let text = tempDiv.textContent || tempDiv.innerText || '';
    
    // Replace common HTML entities and tags with plain text equivalents
    text = text
      .replace(/<br\s*\/?>/gi, '\n')           // <br> -> newline
      .replace(/<\/p>/gi, '\n\n')              // </p> -> double newline
      .replace(/<\/div>/gi, '\n')               // </div> -> newline
      .replace(/<[^>]+>/g, '')                  // Remove all remaining HTML tags
      .replace(/&nbsp;/g, ' ')                  // &nbsp; -> space
      .replace(/&amp;/g, '&')                   // &amp; -> &
      .replace(/&lt;/g, '<')                    // &lt; -> <
      .replace(/&gt;/g, '>')                    // &gt; -> >
      .replace(/&quot;/g, '"')                  // &quot; -> "
      .replace(/&#39;/g, "'")                  // &#39; -> '
      .replace(/\n\s*\n\s*\n/g, '\n\n')         // Remove excessive newlines
      .trim();
    
    return text;
  };

  // Function to replace all keywords in campaign content
  const replaceCampaignVariables = (content: string, recipient: Visitor, channel: string = 'email'): string => {
    if (!content) return '';
    
    const checkInTime = recipient.check_in_at
      ? new Date(recipient.check_in_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
      : '';
    const checkOutTime = recipient.check_out_at
      ? new Date(recipient.check_out_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
      : '';
    const visitDate = recipient.created_at
      ? new Date(recipient.created_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : '';

    // Canonical (without braces). We'll accept {var}, {{var}}, and [var] / [[var]].
    const variables: Record<string, string> = {
      // Visitor
      'visitor_name': recipient.full_name || '',
      'nome': recipient.full_name || '',
      'visitor_email': recipient.email || '',
      'visitor_phone': recipient.phone || '',
      'visitor_company': recipient.company_name || 'Particular',
      'department_name': recipient.departments?.name || '-',
      'manager_name': recipient.managers?.name || '-',
      'checkin_time': checkInTime,
      'checkout_time': checkOutTime,
      'visit_date': visitDate,
      'qr_code': recipient.qr_code || '',

      // Company
      'company_name': companyData?.name || '',
    };

    const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    let result = content;
    
    // For WhatsApp, convert HTML to plain text first
    if (channel === 'whatsapp') {
      result = htmlToPlainText(result);
    }
    
    Object.entries(variables).forEach(([key, value]) => {
      const k = escapeRegExp(key);
      // Supported syntaxes:
      // - {key} and {{key}}
      // - [key] and [[key]]
      // - legacy already stored with braces e.g. "{nome}" or "{visitor_name}"
      const patterns = [
        new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'g'),
        new RegExp(`\\{\\s*${k}\\s*\\}`, 'g'),
        new RegExp(`\\[\\[\\s*${k}\\s*\\]\\]`, 'g'),
        new RegExp(`\\[\\s*${k}\\s*\\]`, 'g'),
      ];

      for (const re of patterns) {
        result = result.replace(re, value);
      }
    });

    return result;
  };

  const sendCampaign = async () => {
    if (!selectedCampaign || selectedRecipients.length === 0) {
      toast({ title: t('common.error'), description: t('campaigns.errors.selectRecipient'), variant: 'destructive' });
      return;
    }

    setSending(true);
    const recipients = visitors.filter(v => selectedRecipients.includes(v.id));
    let sent = 0;

    for (const recipient of recipients) {
      try {
        const processedContent = replaceCampaignVariables(selectedCampaign.content || '', recipient, selectedCampaign.channel);
        const processedSubject = replaceCampaignVariables(selectedCampaign.subject || selectedCampaign.title || '', recipient, selectedCampaign.channel);

        if (selectedCampaign.channel === 'email' && recipient.email) {
          await supabase.functions.invoke('send-email', {
            body: {
              to: recipient.email,
              subject: processedSubject,
              html: processedContent,
              company_id: companyId,
              attachments: (selectedCampaign as any).attachments || []
            }
          });
          sent++;
        } else if (selectedCampaign.channel === 'whatsapp' && recipient.phone) {
          // Get first connected instance
          const { data: instances } = await supabase
            .from('whatsapp_instances')
            .select('instance_name')
            .eq('company_id', companyId)
            .eq('status', 'connected')
            .limit(1);

          if (instances && instances.length > 0) {
            await supabase.functions.invoke('whatsapp', {
              body: {
                action: 'send-message',
                instance_name: instances[0].instance_name,
                phone: recipient.phone,
                message: processedContent
              }
            });
            sent++;
          }
        }
      } catch (error) {
        console.error(`Error sending to ${recipient.full_name}:`, error);
      }
    }

    // Update campaign status - if it was already sent, increment total_sent instead of resetting
    const currentTotal = selectedCampaign.total_sent || 0;
    await supabase.from('campaigns').update({
      status: 'sent',
      sent_at: selectedCampaign.sent_at || new Date().toISOString(),
      total_sent: currentTotal + sent
    }).eq('id', selectedCampaign.id);

    setSending(false);
    setIsSendDialogOpen(false);
    toast({ title: t('campaigns.sentSuccess'), description: `${sent} de ${recipients.length} mensagens enviadas` });
    fetchData();
  };

  const deleteCampaign = async (id: string) => {
    const { error } = await supabase.from('campaigns').delete().eq('id', id);
    if (error) toast({ title: t('common.error'), variant: 'destructive' });
    else { toast({ title: t('campaigns.delete') }); fetchData(); }
  };

  const applyTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      setForm(prev => ({
        ...prev,
        subject: template.subject || prev.subject,
        content: template.content,
        channel: template.channel
      }));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingAttachment(true);
    const newAttachments = [...form.attachments];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      // Validate size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: 'Ficheiro muito grande', description: `${file.name} excede o limite de 5MB`, variant: 'destructive' });
        continue;
      }

      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
        };
        reader.readAsDataURL(file);
      });

      newAttachments.push({
        filename: file.name,
        content: base64,
        contentType: file.type
      });
    }

    setForm(prev => ({ ...prev, attachments: newAttachments }));
    setUploadingAttachment(false);
  };

  const removeAttachment = (index: number) => {
    setForm(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index)
    }));
  };

  const filtered = campaigns.filter(c => c.title?.toLowerCase().includes(search.toLowerCase()));

  const statusColors: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    sent: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    failed: 'bg-destructive/10 text-destructive'
  };

  const statusLabels: Record<string, string> = {
    draft: t('campaigns.status.draft'),
    scheduled: t('campaigns.status.scheduled'),
    sent: t('campaigns.status.sent'),
    failed: t('campaigns.status.failed')
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('campaigns.title')}</h1>
          <p className="text-muted-foreground">{t('campaigns.subtitle')}</p>
        </div>
        {!canUseEmailCampaigns && !isBlocked ? (
          <Button onClick={() => setShowUpgradeModal(true)}>
            <Lock className="mr-2 h-4 w-4" />{t('campaigns.newCampaign')}
          </Button>
        ) : (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={(e) => {
                if (isBlocked) {
                  e.preventDefault();
                  setShowUpgradeModal(true);
                }
              }}><Plus className="mr-2 h-4 w-4" />{t('campaigns.newCampaign')}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingCampaign ? (t('campaigns.editCampaign') || 'Editar Campanha') : t('campaigns.createCampaign')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>{t('campaigns.campaignTitle')} *</Label>
                    <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
                  </div>
                  <div>
                    <Label>{t('campaigns.channel')}</Label>
                    <Select value={form.channel} onValueChange={v => setForm({ ...form, channel: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {templates.length > 0 && (
                  <div>
                    <Label>{t('campaigns.useTemplate')}</Label>
                    <Select onValueChange={applyTemplate}>
                      <SelectTrigger><SelectValue placeholder={t('common.select') + "..."} /></SelectTrigger>
                      <SelectContent>
                        {templates.filter(t => t.channel === form.channel || form.channel === 'both').map(t => (
                          <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {form.channel === 'email' && (
                  <div>
                    <Label>{t('campaigns.subject')}</Label>
                    <Input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
                  </div>
                )}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>{t('campaigns.content')}</Label>
                    <div className="flex bg-muted p-1 rounded-md">
                      <button
                        type="button"
                        onClick={() => setEditorMode('visual')}
                        className={`px-2 py-1 text-xs rounded-sm ${editorMode === 'visual' ? 'bg-background shadow-sm' : ''}`}
                      >
                        Visual
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorMode('source')}
                        className={`px-2 py-1 text-xs rounded-sm ${editorMode === 'source' ? 'bg-background shadow-sm' : ''}`}
                      >
                        HTML
                      </button>
                    </div>
                  </div>

                  {editorMode === 'source' ? (
                    <Textarea
                      value={form.content}
                      onChange={e => setForm({ ...form, content: e.target.value })}
                      rows={10}
                      className="font-mono text-sm"
                      placeholder={t('campaigns.form.contentPlaceholder') || "Use {nome} para inserir o nome do destinatário"}
                    />
                  ) : (
                    <div
                      className="min-h-[250px] p-3 border rounded-md focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 overflow-auto bg-white dark:bg-slate-950"
                      contentEditable
                      onBlur={(e) => setForm({ ...form, content: e.currentTarget.innerHTML })}
                      dangerouslySetInnerHTML={{ __html: form.content }}
                      style={{ outline: 'none' }}
                    />
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('campaigns.variables')}:{' '}
                    {'{nome}, {visitor_email}, {visitor_phone}, {visitor_company}, {department_name}, {manager_name}, {visit_date}, {checkin_time}, {checkout_time}, {qr_code}, {company_name}'}
                    {' '} (também aceita {'{{nome}}'} e {'[[nome]]'})
                  </p>
                </div>

                {form.channel === 'email' && (
                  <div className="space-y-2">
                    <Label>Anexos (Max 5MB un.)</Label>
                    <div className="border-2 border-dashed rounded-lg p-4 text-center">
                      <input
                        type="file"
                        id="attachments"
                        className="hidden"
                        multiple
                        onChange={handleFileChange}
                      />
                      <label htmlFor="attachments" className="cursor-pointer flex flex-col items-center gap-2">
                        <Plus className="h-6 w-6 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">Clique para adicionar anexos</span>
                      </label>
                    </div>

                    {form.attachments.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {form.attachments.map((att, i) => (
                          <div key={i} className="flex items-center justify-between p-2 bg-muted rounded-md text-xs">
                            <span className="truncate flex-1 mr-2">{att.filename}</span>
                            <button
                              type="button"
                              onClick={() => removeAttachment(i)}
                              className="text-destructive hover:text-destructive/80"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {uploadingAttachment && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> A processar anexos...</div>}
                  </div>
                )}
                <Button type="submit" className="w-full">
                  {editingCampaign ? (t('campaigns.updateCampaign') || 'Atualizar Campanha') : t('campaigns.createCampaign')}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="border-border/50">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-primary/10"><MessageSquare className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-2xl font-bold">{campaigns.length}</p>
              <p className="text-sm text-muted-foreground">{t('campaigns.totalCampaigns')}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-green-100 dark:bg-green-900/30"><Send className="h-5 w-5 text-green-600" /></div>
            <div>
              <p className="text-2xl font-bold">{campaigns.filter(c => c.status === 'sent').length}</p>
              <p className="text-sm text-muted-foreground">{t('campaigns.sent')}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-muted"><Clock className="h-5 w-5 text-muted-foreground" /></div>
            <div>
              <p className="text-2xl font-bold">{campaigns.filter(c => c.status === 'draft').length}</p>
              <p className="text-sm text-muted-foreground">{t('campaigns.drafts')}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder={t('campaigns.searchPlaceholder')} value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">{t('campaigns.all')}</TabsTrigger>
          <TabsTrigger value="draft">{t('campaigns.drafts')}</TabsTrigger>
          <TabsTrigger value="sent">{t('campaigns.sent')}</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          {loading ? [1, 2, 3].map(i => <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />) : filtered.length > 0 ? filtered.map(c => (
            <Card key={c.id} className="border-border/50">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${c.channel === 'whatsapp' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-primary/10'}`}>
                      {c.channel === 'whatsapp' ? <MessageSquare className="h-5 w-5 text-green-600" /> : <Mail className="h-5 w-5 text-primary" />}
                    </div>
                    <div>
                      <h3 className="font-medium">{c.title}</h3>
                      <p className="text-sm text-muted-foreground line-clamp-1">{c.subject || c.content?.slice(0, 60) || t('campaigns.noContent')}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span className={`px-2 py-0.5 rounded-full ${statusColors[c.status]}`}>{statusLabels[c.status] || c.status}</span>
                        {c.sent_at && <span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />{c.total_sent || 0} {t('campaigns.status.sent').toLowerCase()}</span>}
                        <span>{new Date(c.created_at).toLocaleDateString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {c.status === 'draft' && (
                      <>
                        <Button size="sm" onClick={() => openSendDialog(c)}>
                          <Send className="mr-2 h-4 w-4" />{t('campaigns.send')}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(c)}>
                          <Edit className="mr-2 h-4 w-4" />{t('common.edit') || 'Editar'}
                        </Button>
                      </>
                    )}
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      onClick={() => openPreviewDialog(c)}
                      title={t('campaigns.preview') || 'Pré-visualizar'}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {c.status === 'sent' && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => resendCampaign(c)}
                        title={t('campaigns.resend') || 'Reenviar'}
                      >
                        <Send className="mr-2 h-4 w-4" />
                        {t('campaigns.resend') || 'Reenviar'}
                      </Button>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader><AlertDialogTitle>{t('campaigns.confirmDelete')}</AlertDialogTitle><AlertDialogDescription>{t('common.noUndo')}</AlertDialogDescription></AlertDialogHeader>
                        <AlertDialogFooter><AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel><AlertDialogAction onClick={() => deleteCampaign(c.id)}>{t('campaigns.delete')}</AlertDialogAction></AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          )) : (
            <Card className="border-border/50">
              <CardContent className="p-8 text-center text-muted-foreground">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>{t('campaigns.noRecipients')}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="draft">
          {filtered.filter(c => c.status === 'draft').length > 0 ? filtered.filter(c => c.status === 'draft').map(c => (
            <Card key={c.id} className="border-border/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${c.channel === 'whatsapp' ? 'bg-green-100' : 'bg-primary/10'}`}>
                      {c.channel === 'whatsapp' ? <MessageSquare className="h-4 w-4 text-green-600" /> : <Mail className="h-4 w-4 text-primary" />}
                    </div>
                    <div>
                      <h3 className="font-medium">{c.title}</h3>
                      <p className="text-sm text-muted-foreground">{c.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}</p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => openSendDialog(c)}><Send className="mr-2 h-4 w-4" />{t('campaigns.send')}</Button>
                </div>
              </CardContent>
            </Card>
          )) : <p className="text-center text-muted-foreground py-8">{t('campaigns.noDrafts') || "Sem rascunhos"}</p>}
        </TabsContent>

        <TabsContent value="sent">
          {filtered.filter(c => c.status === 'sent').length > 0 ? filtered.filter(c => c.status === 'sent').map(c => (
            <Card key={c.id} className="border-border/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${c.channel === 'whatsapp' ? 'bg-green-100' : 'bg-primary/10'}`}>
                      {c.channel === 'whatsapp' ? <MessageSquare className="h-4 w-4 text-green-600" /> : <Mail className="h-4 w-4 text-primary" />}
                    </div>
                    <div>
                      <h3 className="font-medium">{c.title}</h3>
                      <p className="text-sm text-muted-foreground">{c.total_sent || 0} {t('campaigns.status.sent').toLowerCase()} • {c.total_delivered || 0} entregues • {c.total_read || 0} lidos</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      onClick={() => openPreviewDialog(c)}
                      title={t('campaigns.preview') || 'Pré-visualizar'}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => resendCampaign(c)}
                      title={t('campaigns.resend') || 'Reenviar'}
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {t('campaigns.resend') || 'Reenviar'}
                    </Button>
                    <span className="text-sm text-muted-foreground">{c.sent_at && new Date(c.sent_at).toLocaleDateString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )) : <p className="text-center text-muted-foreground py-8">{t('campaigns.noSentCampaigns') || "Sem campanhas enviadas"}</p>}
        </TabsContent>
      </Tabs>

      {/* Send Campaign Dialog */}
      <Dialog open={isSendDialogOpen} onOpenChange={setIsSendDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('campaigns.sendCampaign')}: {selectedCampaign?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label>{t('campaigns.filterStatus')}:</Label>
                <Select value={recipientFilter} onValueChange={setRecipientFilter}>
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('campaigns.all')}</SelectItem>
                    <SelectItem value="pending">{t('visitors.status.pending')}</SelectItem>
                    <SelectItem value="checked_in">{t('visitors.status.active')}</SelectItem>
                    <SelectItem value="checked_out">{t('visitors.status.finished')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="sm" onClick={selectAll}>
                {t('campaigns.selectAll')} ({getFilteredRecipients().length})
              </Button>
            </div>

            <div className="border rounded-lg max-h-64 overflow-y-auto">
              {getFilteredRecipients().length > 0 ? getFilteredRecipients().map(v => (
                <div key={v.id} className="flex items-center gap-3 p-3 border-b last:border-0 hover:bg-muted/50">
                  <Checkbox
                    checked={selectedRecipients.includes(v.id)}
                    onCheckedChange={() => toggleRecipient(v.id)}
                  />
                  <div className="flex-1">
                    <p className="font-medium">{v.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedCampaign?.channel === 'whatsapp' ? v.phone : v.email}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${v.status === 'checked_in' ? 'bg-green-100 text-green-700' : v.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-muted text-muted-foreground'}`}>
                    {v.status === 'checked_in' ? t('visitors.status.active') : v.status === 'pending' ? t('visitors.status.pending') : t('visitors.status.finished')}
                  </span>
                </div>
              )) : (
                <div className="p-6 text-center text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>{t('campaigns.noRecipients')}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                {selectedRecipients.length} {t('campaigns.sendDialog.selected') || "destinatário(s) selecionado(s)"}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setIsSendDialogOpen(false)}>{t('common.cancel')}</Button>
                <Button onClick={sendCampaign} disabled={sending || selectedRecipients.length === 0}>
                  {sending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('campaigns.sending')}</> : <><Send className="mr-2 h-4 w-4" />{t('campaigns.sendCampaign')}</>}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t('campaigns.preview') || 'Pré-visualizar'} - {previewCampaign?.title}
            </DialogTitle>
          </DialogHeader>
          {previewCampaign && (
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-semibold">{t('campaigns.channel')}:</Label>
                <p className="text-sm text-muted-foreground capitalize">{previewCampaign.channel}</p>
              </div>
              {previewCampaign.channel === 'email' && previewCampaign.subject && (
                <div>
                  <Label className="text-sm font-semibold">{t('campaigns.subject')}:</Label>
                  <p className="text-sm text-muted-foreground">{previewCampaign.subject}</p>
                </div>
              )}
              <div>
                <Label className="text-sm font-semibold">{t('campaigns.content')}:</Label>
                {previewCampaign.channel === 'email' ? (
                  <div 
                    className="mt-2 p-4 border rounded-lg bg-white dark:bg-slate-950 min-h-[200px]"
                    dangerouslySetInnerHTML={{ __html: previewCampaign.content || '' }}
                  />
                ) : (
                  <div className="mt-2 p-4 border rounded-lg bg-white dark:bg-slate-950 whitespace-pre-wrap min-h-[200px]">
                    {htmlToPlainText(previewCampaign.content || '')}
                  </div>
                )}
              </div>
              {(previewCampaign as any).attachments && (previewCampaign as any).attachments.length > 0 && (
                <div>
                  <Label className="text-sm font-semibold">Anexos:</Label>
                  <div className="mt-2 space-y-2">
                    {(previewCampaign as any).attachments.map((att: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-muted rounded-md text-sm">
                        <FileText className="h-4 w-4" />
                        <span>{att.filename}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between pt-4 border-t">
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>Status: <span className="capitalize">{previewCampaign.status}</span></p>
                  {previewCampaign.sent_at && (
                    <p>Enviada em: {new Date(previewCampaign.sent_at).toLocaleString('pt-PT')}</p>
                  )}
                  {previewCampaign.total_sent !== null && (
                    <p>Total enviado: {previewCampaign.total_sent}</p>
                  )}
                </div>
                <Button variant="outline" onClick={() => setIsPreviewDialogOpen(false)}>
                  {t('common.close') || 'Fechar'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <UpgradeModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        type={isBlocked ? 'blocked' : 'feature'}
        feature={t('campaigns.featureName')}
        currentPlan={plan?.name}
      />
    </div>
  );
}