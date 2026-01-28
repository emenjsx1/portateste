import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { generateVisitorCode } from '@/lib/visitorCode';
import { useTranslation } from 'react-i18next';
import {
  LogIn,
  LogOut,
  Users,
  Clock,
  Sun,
  QrCode,
  Search,
  UserPlus
} from 'lucide-react';
import { sendAutomatedNotifications } from '@/utils/notifications';

interface Visitor {
  id: string;
  full_name: string;
  status: string;
  check_in_at: string | null;
  qr_code?: string | null;
  phone?: string | null;
  email?: string | null;
  departments?: { name: string } | null;
}

interface Department {
  id: string;
  name: string;
}

interface Manager {
  id: string;
  name: string;
  department_id: string | null;
  email?: string | null;
  phone?: string | null;
}

export default function CheckIn() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeVisitors, setActiveVisitors] = useState<Visitor[]>([]);
  const [pendingVisitors, setPendingVisitors] = useState<Visitor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyData, setCompanyData] = useState<any>(null);
  const [companyName, setCompanyName] = useState<string>('');
  const [showCheckInDialog, setShowCheckInDialog] = useState(false);
  const [showCheckOutDialog, setShowCheckOutDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingSearchQuery, setPendingSearchQuery] = useState('');
  const [checkInTab, setCheckInTab] = useState<'search' | 'manual'>('search');
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    document_number: '',
    photo_url: '',
    company_name: '',
    department_id: '',
    manager_id: ''
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      const { data } = await supabase.from('profiles').select('company_id').eq('id', user.id).maybeSingle();
      if (data?.company_id) {
        setCompanyId(data.company_id);

        // Fetch company details, departments and managers
        const [companyRes, deptRes, mgrRes] = await Promise.all([
          supabase.from('companies').select('*').eq('id', data.company_id).maybeSingle(),
          supabase.from('departments').select('id, name').eq('company_id', data.company_id).order('name'),
          supabase.from('managers').select('id, name, department_id, email, phone').eq('company_id', data.company_id).order('name')
        ]);

        if (companyRes.data) {
          setCompanyData(companyRes.data);
          setCompanyName(companyRes.data.name);
        }
        if (deptRes.data) setDepartments(deptRes.data);
        if (mgrRes.data) setManagers(mgrRes.data);
      }
    }
    fetchProfile();
  }, [user]);

  useEffect(() => {
    if (companyId) {
      fetchActiveVisitors();
      fetchPendingVisitors();
    }
  }, [companyId]);

  const filteredManagers = formData.department_id
    ? managers.filter(m => m.department_id === formData.department_id)
    : managers;

  const fetchActiveVisitors = async () => {
    const { data, error } = await supabase
      .from('visitors')
      .select('id, full_name, status, check_in_at, qr_code, phone, email, departments(name)')
      .eq('status', 'checked_in')
      .order('check_in_at', { ascending: false });

    if (!error) setActiveVisitors(data || []);
    setLoading(false);
  };

  const fetchPendingVisitors = async () => {
    const { data, error } = await supabase
      .from('visitors')
      .select('id, full_name, status, check_in_at, qr_code, phone, email, departments(name)')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (!error) setPendingVisitors(data || []);
  };

  // Document upload
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const handleDocumentUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!event.target.files || event.target.files.length === 0 || !companyId) return;
      setUploadingDoc(true);

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${companyId}_${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('visitor-documents')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('visitor-documents')
        .getPublicUrl(filePath);

      setFormData(prev => ({ ...prev, photo_url: publicUrl }));
      toast({ title: 'Documento carregado com sucesso!' });

    } catch (error: any) {
      console.error('Document upload error:', error);
      toast({ title: 'Erro ao carregar documento', description: error.message, variant: 'destructive' });
    } finally {
      setUploadingDoc(false);
    }
  };

  // Formata telefone com prefixo 258 se necessário
  const formatPhoneWithPrefix = (phone: string): string => {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('258')) return cleaned;
    if (cleaned.startsWith('8') && cleaned.length === 9) return `258${cleaned}`;
    return cleaned;
  };

  // Check-in de visitante pendente (já registado via QR público)
  const handleCheckInPending = async (visitor: Visitor) => {
    const { error } = await supabase
      .from('visitors')
      .update({
        status: 'checked_in',
        check_in_at: new Date().toISOString()
      })
      .eq('id', visitor.id);

    if (error) {
      toast({ title: t('common.error'), description: 'Falha ao registar entrada', variant: 'destructive' });
    } else {
      toast({ title: t('checkin.successCheckIn'), description: `${visitor.full_name} entrou - Código: ${visitor.qr_code}` });

      // Get full visitor data for notification (manager_id might be missing in basic Visitor interface)
      const { data: fullVisitor } = await supabase.from('visitors').select('*').eq('id', visitor.id).maybeSingle();

      if (fullVisitor && companyData) {
        const manager = managers.find(m => m.id === fullVisitor.manager_id);
        const department = departments.find(d => d.id === fullVisitor.department_id);

        sendAutomatedNotifications('check_in', {
          visitor: {
            id: fullVisitor.id,
            full_name: fullVisitor.full_name,
            email: fullVisitor.email,
            phone: fullVisitor.phone,
            company_name: fullVisitor.company_name,
            notes: fullVisitor.notes
          },
          company: {
            id: companyData.id,
            name: companyData.name,
            email: companyData.email,
            phone: companyData.phone
          },
          manager: manager ? {
            name: manager.name,
            email: manager.email,
            phone: manager.phone
          } : undefined,
          departmentName: department?.name
        });
      }

      setShowCheckInDialog(false);
      fetchActiveVisitors();
      fetchPendingVisitors();
    }
  };

  // Check-in manual (novo visitante)
  const handleManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast({ title: t('common.error'), description: 'Empresa não configurada', variant: 'destructive' });
      return;
    }

    // Get visitor count for sequential code
    const { count: existingCount } = await supabase
      .from('visitors')
      .select('*', { count: 'exact', head: true })
      .eq('company_id', companyId);

    const qrCode = generateVisitorCode(companyName || 'VIS', existingCount || 0);
    const formattedPhone = formatPhoneWithPrefix(formData.phone);

    // Close modal immediately
    setShowCheckInDialog(false);
    const visitorName = formData.full_name;
    const savedFormData = { ...formData };

    // Reset form immediately
    setFormData({ full_name: '', email: '', phone: '', document_number: '', photo_url: '', company_name: '', department_id: '', manager_id: '' });

    const { data: newVisitor, error } = await supabase.from('visitors').insert([{
      full_name: savedFormData.full_name,
      email: savedFormData.email || null,
      phone: formattedPhone || null,
      document_number: savedFormData.document_number || null,
      photo_url: savedFormData.photo_url || null,
      company_name: savedFormData.company_name || null,
      department_id: savedFormData.department_id || null,
      manager_id: savedFormData.manager_id || null,
      company_id: companyId,
      created_by: user?.id,
      status: 'pending',
      qr_code: qrCode
    }]).select().single();

    if (error) {
      toast({ title: t('common.error'), description: 'Falha ao registar entrada', variant: 'destructive' });
    } else {
      toast({ 
        title: 'Registo criado', 
        description: `${visitorName} aguarda aprovação do gestor` 
      });

      // Send notification for approval request (new_visitor event) - async, don't block
      if (newVisitor && companyData) {
        const manager = managers.find(m => m.id === newVisitor.manager_id);
        const department = departments.find(d => d.id === newVisitor.department_id);

        // Trigger notification via Edge Function (same as quiosque) - fire and forget
        supabase.functions.invoke('send-visitor-notifications', {
          body: {
            visitor_id: newVisitor.id,
            event_type: 'new_visitor',
            company_id: companyId
          }
        }).catch(err => console.error('Notification error:', err));
      }

      // Refresh visitors list - async, don't block
      fetchPendingVisitors().catch(err => console.error('Fetch pending error:', err));
      fetchActiveVisitors().catch(err => console.error('Fetch active error:', err));
    }
  };

  const handleCheckOut = async (visitorId: string, visitorName: string) => {
    const { error } = await supabase
      .from('visitors')
      .update({
        status: 'checked_out',
        check_out_at: new Date().toISOString()
      })
      .eq('id', visitorId);

    if (error) {
      toast({ title: t('common.error'), description: 'Falha ao registar saída', variant: 'destructive' });
    } else {
      toast({ title: t('checkin.successCheckOut'), description: `${visitorName} saiu com sucesso` });

      // Get visitor data for notification
      const { data: visitor } = await supabase.from('visitors').select('*').eq('id', visitorId).maybeSingle();

      if (visitor && companyData) {
        const manager = managers.find(m => m.id === visitor.manager_id);
        const department = departments.find(d => d.id === visitor.department_id);
        const feedbackLink = `${window.location.origin}/feedback/${visitorId}`;

        console.log('Sending checkout notification for', visitor.full_name);
        await sendAutomatedNotifications('check_out', {
          visitor: {
            id: visitor.id,
            full_name: visitor.full_name,
            email: visitor.email,
            phone: visitor.phone,
            company_name: visitor.company_name,
            notes: visitor.notes
          },
          company: {
            id: companyData.id,
            name: companyData.name,
            email: companyData.email,
            phone: companyData.phone
          },
          manager: manager ? {
            name: manager.name,
            email: manager.email,
            phone: manager.phone
          } : undefined,
          departmentName: department?.name,
          feedbackLink
        });
      }

      await fetchActiveVisitors();
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return t('dashboard.greeting.morning');
    if (hour < 18) return t('dashboard.greeting.afternoon');
    return t('dashboard.greeting.evening');
  };

  const filteredActiveVisitors = activeVisitors.filter(v =>
    v.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (v.qr_code && v.qr_code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredPendingVisitors = pendingVisitors.filter(v =>
    v.full_name.toLowerCase().includes(pendingSearchQuery.toLowerCase()) ||
    (v.qr_code && v.qr_code.toLowerCase().includes(pendingSearchQuery.toLowerCase())) ||
    (v.phone && v.phone.includes(pendingSearchQuery))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-2xl font-bold text-primary">{t('checkin.title')}</h1>
        <p className="text-muted-foreground">{t('checkin.subtitle')}</p>
      </div>

      {/* Terminal Card */}
      <Card className="border-border/50 max-w-4xl mx-auto">
        <CardContent className="p-6">
          {/* Terminal Header */}
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-border">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              <span className="font-semibold">{t('checkin.terminalTitle')}</span>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <div>
                <p className="text-muted-foreground">{formatDate(currentTime)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span className="font-bold text-lg">{formatTime(currentTime)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Sun className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-xs">28°C</p>
                  <p className="text-xs text-muted-foreground">{t('dashboard.weather.sunny')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Greeting */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold mb-2">
              {getGreeting()} <span className="text-2xl">👋</span>
            </h2>
            <p className="text-muted-foreground">
              {t('checkin.greeting')}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="grid sm:grid-cols-2 gap-6 max-w-2xl mx-auto mb-8">
            <Card
              className="border-2 border-green-200 hover:border-green-400 cursor-pointer transition-all hover:shadow-lg"
              onClick={() => setShowCheckInDialog(true)}
            >
              <CardContent className="p-8 text-center">
                <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                  <LogIn className="h-8 w-8 text-green-600" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('checkin.checkInBtn')}</h3>
                <p className="text-sm text-muted-foreground">{t('checkin.checkInDesc')}</p>
              </CardContent>
            </Card>

            <Card
              className="border-2 border-amber-200 hover:border-amber-400 cursor-pointer transition-all hover:shadow-lg"
              onClick={() => setShowCheckOutDialog(true)}
            >
              <CardContent className="p-8 text-center">
                <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
                  <LogOut className="h-8 w-8 text-amber-600" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('checkin.checkOutBtn')}</h3>
                <p className="text-sm text-muted-foreground">{t('checkin.checkOutDesc')}</p>
              </CardContent>
            </Card>
          </div>

          {/* Active Visitors Count */}
          <div className="bg-muted/50 rounded-lg p-6">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Users className="h-5 w-5 text-green-500" />
              <span className="font-semibold">{t('checkin.activeVisitors')}: {activeVisitors.length}</span>
            </div>

            {loading ? (
              <div className="flex gap-2 justify-center">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-12 w-32 bg-muted animate-pulse rounded-lg" />
                ))}
              </div>
            ) : activeVisitors.length > 0 ? (
              <div className="flex flex-wrap gap-2 justify-center">
                {activeVisitors.slice(0, 5).map((visitor) => (
                  <div
                    key={visitor.id}
                    className="flex items-center gap-2 px-4 py-2 bg-background rounded-lg border border-border"
                  >
                    <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                      <Users className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{visitor.full_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{visitor.qr_code}</p>
                    </div>
                  </div>
                ))}
                {activeVisitors.length > 5 && (
                  <div className="px-4 py-2 bg-muted rounded-lg text-sm text-muted-foreground flex items-center">
                    +{activeVisitors.length - 5} {t('common.more')}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-center text-muted-foreground">{t('checkin.noActiveVisitors')}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Check-in Dialog */}
      <Dialog open={showCheckInDialog} onOpenChange={setShowCheckInDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LogIn className="h-5 w-5 text-green-600" />
              {t('checkin.confirmCheckIn')}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('checkin.checkInDesc') || "Registe a entrada de um visitante existente ou crie um novo registo."}
            </DialogDescription>
          </DialogHeader>

          <Tabs value={checkInTab} onValueChange={(v) => setCheckInTab(v as 'search' | 'manual')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="search" className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                {t('visitors.searchPlaceholder')}
              </TabsTrigger>
              <TabsTrigger value="manual" className="flex items-center gap-2">
                <UserPlus className="h-4 w-4" />
                {t('checkin.manualRegister')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="search" className="space-y-4 mt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t('checkin.searchPlaceholder')}
                  value={pendingSearchQuery}
                  onChange={e => setPendingSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2">
                {filteredPendingVisitors.length > 0 ? (
                  filteredPendingVisitors.map(visitor => (
                    <div
                      key={visitor.id}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
                          <Users className="h-5 w-5 text-yellow-600" />
                        </div>
                        <div>
                          <p className="font-medium">{visitor.full_name}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {visitor.qr_code && (
                              <span className="font-mono text-primary font-semibold">{visitor.qr_code}</span>
                            )}
                            {visitor.phone && <span>• {visitor.phone}</span>}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => handleCheckInPending(visitor)}
                      >
                        <LogIn className="h-4 w-4 mr-1" />
                        {t('checkin.checkInBtn')}
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p>{pendingSearchQuery ? t('qrcodes.noVisitors') : t('checkin.noActiveVisitors')}</p>
                    <p className="text-xs mt-1">Use "{t('checkin.manualRegister')}" {t('common.toCreateNew')}</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="manual" className="mt-4">
              <form onSubmit={handleManualCheckIn} className="space-y-4">
                <div>
                  <Label>{t('visitors.form.fullName')} *</Label>
                  <Input
                    value={formData.full_name}
                    onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                    required
                    placeholder={t('auth.namePlaceholder')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>{t('visitors.table.department')}</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      value={formData.department_id}
                      onChange={e => setFormData({ ...formData, department_id: e.target.value, manager_id: '' })}
                    >
                      <option value="">{t('common.select')}...</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label>{t('visitors.form.manager')} *</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      value={formData.manager_id}
                      onChange={e => setFormData({ ...formData, manager_id: e.target.value })}
                      required
                    >
                      <option value="">{t('common.select')}...</option>
                      {filteredManagers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <Label>{t('visitors.form.company')}</Label>
                  <Input
                    value={formData.company_name}
                    onChange={e => setFormData({ ...formData, company_name: e.target.value })}
                    placeholder={t('settings.companyNamePlaceholder')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>{t('visitors.form.email')}</Label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      placeholder="email@exemplo.com"
                    />
                  </div>
                  <div>
                    <Label>{t('visitors.form.phone')}</Label>
                    <Input
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+258 84 xxx xxxx"
                    />
                  </div>
                </div>
                <div>
                  <Label>Documento de Identificação (Opcional)</Label>
                  <div className="mt-1 flex items-center gap-4">
                    {formData.photo_url ? (
                      <div className="relative group h-20 w-32 border rounded overflow-hidden">
                        <img src={formData.photo_url} alt="Documento" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, photo_url: '' }))}
                          className="absolute inset-0 bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs"
                        >
                          Remover
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-muted-foreground/30 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <QrCode className="h-8 w-8 text-muted-foreground/50 mb-2" />
                          <p className="text-sm text-muted-foreground">Clique para carregar ou tirar foto</p>
                          <p className="text-xs text-muted-foreground/60">(BI, Passaporte, etc)</p>
                        </div>
                        <input type="file" className="hidden" accept="image/*" capture="environment" onChange={handleDocumentUpload} />
                      </label>
                    )}
                    {uploadingDoc && <div className="h-5 w-5 border-2 border-primary border-t-transparent animate-spin rounded-full" />}
                  </div>
                </div>
                <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">
                  <LogIn className="mr-2 h-4 w-4" />
                  {t('checkin.confirmCheckIn')}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Check-out Dialog */}
      <Dialog open={showCheckOutDialog} onOpenChange={setShowCheckOutDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LogOut className="h-5 w-5 text-amber-600" />
              {t('checkin.confirmCheckOut')}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('checkin.checkOutDesc') || "Selecione um visitante para registar a saída."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('checkin.searchPlaceholder')}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {filteredActiveVisitors.length > 0 ? (
                filteredActiveVisitors.map(visitor => (
                  <div
                    key={visitor.id}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                        <Users className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium">{visitor.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {visitor.qr_code && <span className="font-mono text-primary font-semibold">{visitor.qr_code}</span>}
                          {visitor.qr_code && visitor.departments?.name && ' • '}
                          {visitor.departments?.name || ''}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-amber-600 border-amber-200 hover:bg-amber-50"
                      onClick={() => {
                        handleCheckOut(visitor.id, visitor.full_name);
                        setShowCheckOutDialog(false);
                      }}
                    >
                      <LogOut className="h-4 w-4 mr-1" />
                      {t('checkin.confirmCheckOut')}
                    </Button>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>{t('checkin.noActiveVisitors')}</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
