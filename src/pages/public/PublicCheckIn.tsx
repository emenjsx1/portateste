import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useSearchParams, useParams } from 'react-router-dom';
import { generateVisitorCode, generateFallbackCode } from '@/lib/visitorCode';
import { sendAutomatedNotifications } from '@/utils/notifications';
import {
  User,
  Phone,
  Mail,
  Building2,
  FileText,
  CheckCircle2,
  Loader2,
  QrCode,
  Clock,
  MapPin,
  Camera,
  UserCheck
} from 'lucide-react';

interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
}

interface Department {
  id: string;
  name: string;
}

interface Manager {
  id: string;
  name: string;
  department_id: string | null;
  email?: string;
  phone?: string;
}

export default function PublicCheckIn() {
  const [searchParams] = useSearchParams();
  const { companyId: paramCompanyId } = useParams();
  const companyCode = paramCompanyId || searchParams.get('c');

  const [company, setCompany] = useState<Company | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [visitorCode, setVisitorCode] = useState('');
  const { toast } = useToast();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    company_name: '',
    department_id: '',
    manager_id: '',
    notes: '',
    photo_url: ''
  });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [historyCache, setHistoryCache] = useState<Map<string, any>>(new Map());
  const historyCheckTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    async function fetchCompany() {
      if (!companyCode) {
        setLoading(false);
        return;
      }

      // Try to find company by QR code public identifier or slug first
      let { data: companyData, error } = await supabase
        .from('companies')
        .select('id, name, logo_url, address, email, phone')
        .or(`qr_code_public.eq.${companyCode},slug.eq.${companyCode}`)
        .maybeSingle();

      // If not found, and companyCode is a valid UUID, try by ID
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyCode);
      if (!companyData && isUuid) {
        const { data: idData, error: idError } = await supabase
          .from('companies')
          .select('id, name, logo_url, address, email, phone')
          .eq('id', companyCode)
          .maybeSingle();

        if (idData) companyData = idData;
        if (idError) error = idError;
      }

      if (error || !companyData) {
        console.error('Error fetching company:', error || 'Company not found');
        setLoading(false);
        return;
      }

      setCompany(companyData);

      // Fetch departments and managers
      const [deptRes, mgrRes] = await Promise.all([
        supabase.from('departments').select('id, name').eq('company_id', companyData.id).order('name'),
        supabase.from('managers').select('id, name, department_id, email, phone').eq('company_id', companyData.id).order('name')
      ]);

      if (deptRes.data) setDepartments(deptRes.data);
      if (mgrRes.data) setManagers(mgrRes.data);

      setLoading(false);
    }

    fetchCompany();

    // Cleanup timeout on unmount
    return () => {
      if (historyCheckTimeoutRef.current) {
        clearTimeout(historyCheckTimeoutRef.current);
      }
    };
  }, [companyCode]);

  // Formata telefone com prefixo 258 se necessário
  const formatPhoneWithPrefix = (phone: string): string => {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('258')) return cleaned;
    if (cleaned.startsWith('8') && cleaned.length === 9) return `258${cleaned}`;
    return cleaned;
  };

  const checkVisitorHistory = async (field: 'email' | 'phone', value: string) => {
    if (!value || value.length < 4) return;
    if (!company?.id) return;

    // Clear previous timeout
    if (historyCheckTimeoutRef.current) {
      clearTimeout(historyCheckTimeoutRef.current);
    }

    // Create cache key
    const cacheKey = `${field}:${value}`;
    
    // Check cache first
    if (historyCache.has(cacheKey)) {
      const cached = historyCache.get(cacheKey);
      if (cached) {
        setForm(prev => ({
          ...prev,
          full_name: cached.full_name,
          company_name: cached.company_name || prev.company_name,
          photo_url: cached.photo_url || ''
        }));
        if (cached.photo_url) {
          toast({ title: 'Bem-vindo de volta!', description: 'Os seus dados foram preenchidos automaticamente.' });
        }
      }
      return;
    }

    // Debounce: wait 500ms before making the query
    historyCheckTimeoutRef.current = setTimeout(async () => {
      let query = supabase
        .from('visitors')
        .select('full_name, company_name, photo_url')
        .eq('company_id', company.id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (field === 'email') {
        query = query.eq('email', value);
      } else {
        const formatted = formatPhoneWithPrefix(value);
        query = query.eq('phone', formatted);
      }

      const { data } = await query;
      const lastVisit = data?.[0] as any;

      if (lastVisit) {
        // Cache the result
        setHistoryCache(prev => new Map(prev).set(cacheKey, lastVisit));
        
        setForm(prev => ({
          ...prev,
          full_name: lastVisit.full_name,
          company_name: lastVisit.company_name || prev.company_name,
          photo_url: lastVisit.photo_url || ''
        }));

        if (lastVisit.photo_url) {
          toast({ title: 'Bem-vindo de volta!', description: 'Os seus dados foram preenchidos automaticamente.' });
        }
      }
    }, 500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    setSubmitting(true);

    let photoUrl = '';

    // Upload document if exists
    if (documentFile) {
      const fileExt = documentFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${company.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('visitor-documents')
        .upload(filePath, documentFile);

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('visitor-documents')
          .getPublicUrl(filePath);
        photoUrl = publicUrl;
      }
    }

    let finalManagerId = form.manager_id;
    let assignedManager: Manager | undefined;

    try {
      // Smart Check-in: Automatic Load Balancing
      if (form.manager_id === 'auto' && form.department_id) {
        // Use filtered managers data already loaded (no need for extra query)
        // Count active visitors per manager from filtered managers
        const managerCounts: Record<string, number> = {};
        filteredManagers.forEach(m => managerCounts[m.id] = 0);

        // Only query if we have managers to balance
        if (filteredManagers.length > 0) {
          const { data: activeVisitors } = await supabase
            .from('visitors')
            .select('manager_id')
            .eq('department_id', form.department_id)
            .eq('status', 'checked_in')
            .in('manager_id', filteredManagers.map(m => m.id));

          activeVisitors?.forEach(v => {
            if (v.manager_id && managerCounts[v.manager_id] !== undefined) {
              managerCounts[v.manager_id]++;
            }
          });
        }

        // Find manager with minimum visitors
        let minCount = Infinity;
        let selectedManagerId = '';

        Object.entries(managerCounts).forEach(([id, count]) => {
          if (count < minCount) {
            minCount = count;
            selectedManagerId = id;
          }
        });

        if (selectedManagerId) {
          finalManagerId = selectedManagerId;
          assignedManager = managers.find(m => m.id === selectedManagerId);
        }
      } else if (finalManagerId) {
        assignedManager = managers.find(m => m.id === finalManagerId);
      }

      // Get visitor count for this company to generate sequential code (optimized)
      const { count: existingCount } = await supabase
        .from('visitors')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', company.id);

      // Generate IDs/codes locally
      const visitorId = crypto.randomUUID();
      const qrCode = generateVisitorCode(company.name, existingCount || 0);
      const formattedPhone = formatPhoneWithPrefix(form.phone);

      const { error: insertError } = await supabase.from('visitors').insert([
        {
          id: visitorId,
          full_name: form.full_name,
          email: form.email || null,
          phone: formattedPhone || null,
          document_type: null,
          document_number: null,
          company_name: form.company_name || null,
          company_id: company.id,
          department_id: form.department_id || null,
          manager_id: finalManagerId || null,
          notes: form.notes || null,
          status: 'pending',
          qr_code: qrCode,
          photo_url: photoUrl
        },
      ]);

      if (insertError) {
        console.error('Visitor insert error:', insertError);
        toast({ title: 'Erro', description: 'Falha ao registar visita', variant: 'destructive' });
        setSubmitting(false);
        return;
      }

      // Create visit history entry
      await supabase.from('visit_history').insert([
        {
          visitor_id: visitorId,
          company_id: company.id,
          action: 'registered',
          notes: 'Registo via QR Code público',
        },
      ]);

      // Welcome email is handled by 'new_visitor' notification event in backend

      // Send welcome email (Removed locally, now handled by Edge Function notification 'new_visitor')
      // ... 

      // Trigger Edge Function for Notifications
      await triggerNotifications(visitorId, company.id);

      setVisitorCode(qrCode);
      setSuccess(true);
    } catch (err) {
      console.error('Submit error:', err);
      toast({ title: 'Erro', description: 'Falha ao registar visita', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredManagers = form.department_id
    ? managers.filter(m => m.department_id === form.department_id)
    : managers;

  const handleManagerSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const managerId = e.target.value;

    // Auto-select department if manager is chosen first
    const manager = managers.find(m => m.id === managerId);
    if (manager && manager.department_id) {
      setForm({
        ...form,
        manager_id: managerId,
        department_id: manager.department_id
      });
    } else {
      setForm({ ...form, manager_id: managerId });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-8">
            <QrCode className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-bold mb-2">Empresa não encontrada</h2>
            <p className="text-muted-foreground">
              O código QR não é válido ou a empresa não existe.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center border-0 shadow-xl">
          <CardContent className="p-8">
            <div className="h-20 w-20 mx-auto mb-6 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <Clock className="h-10 w-10 text-yellow-600" />
            </div>
            <h2 className="text-2xl font-bold mb-2 text-yellow-700">Aguardando Aprovação</h2>
            <p className="text-muted-foreground mb-6">
              O seu registo foi recebido. Você receberá uma notificação (Email/WhatsApp) assim que a sua visita for aprovada pelo gestor.
            </p>

            <div className="bg-white/50 dark:bg-black/20 rounded-xl p-6 mb-6">
              <p className="text-sm font-medium mb-1">Pessoa a visitar:</p>
              <p className="text-lg font-bold text-primary">
                {managers.find(m => m.id === form.manager_id)?.name || 'N/A'}
              </p>
            </div>

            <Button onClick={() => window.location.reload()} variant="outline">
              Voltar ao Início
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Handle Notifications via Edge Function
  const triggerNotifications = async (visitorId: string, companyId: string) => {
    try {
      const { error } = await supabase.functions.invoke('send-visitor-notifications', {
        body: {
          visitor_id: visitorId,
          event_type: 'new_visitor',
          company_id: companyId
        }
      });
      if (error) console.error('Notification Edge Function Error:', error);
    } catch (err) {
      console.error('Failed to trigger notifications:', err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          {company.logo_url ? (
            <img src={company.logo_url} alt={company.name} className="h-16 mx-auto mb-4" />
          ) : (
            <div className="h-16 w-16 mx-auto mb-4 rounded-xl bg-primary/10 flex items-center justify-center">
              <Building2 className="h-8 w-8 text-primary" />
            </div>
          )}
          <h1 className="text-2xl font-bold">{company.name}</h1>
          <p className="text-muted-foreground">Registo de Visitante</p>
          {company.address && (
            <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-2">
              <MapPin className="h-4 w-4" />
              {company.address}
            </p>
          )}
        </div>

        {/* Form */}
        <Card className="border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Dados do Visitante
            </CardTitle>
            <CardDescription>
              Preencha os campos abaixo para registar a sua visita
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Returning Visitor Lookup */}
            <div className="mb-6 p-4 bg-muted/30 rounded-lg border border-border/50">
              <div className="flex items-center justify-between mb-4">
                <Label className="text-base font-medium">Já visitou esta empresa antes?</Label>
                <div className="flex items-center space-x-2">
                  {/* Using a simple button toggle for better UX than checkbox */}
                  <Button
                    type="button"
                    variant={form.full_name ? "ghost" : "outline"}
                    size="sm"
                    onClick={() => {
                      // Reset form if they toggle this? Maybe not, just focus field.
                      const el = document.getElementById('returning-lookup');
                      if (el) el.focus();
                    }}
                  >
                    Sim, quero recuperar meus dados
                  </Button>
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  id="returning-lookup"
                  placeholder="Pesquise pelo seu Email ou Telefone..."
                  onBlur={(e) => {
                    const val = e.target.value;
                    if (val.includes('@')) checkVisitorHistory('email', val);
                    else if (val.length > 0) checkVisitorHistory('phone', val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const val = e.currentTarget.value;
                      if (val.includes('@')) checkVisitorHistory('email', val);
                      else if (val.length > 0) checkVisitorHistory('phone', val);
                    }
                  }}
                />
                <Button type="button" size="icon" variant="secondary">
                  <UserCheck className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Digite seu email ou telefone e pressione Enter para preencher automaticamente.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Nome Completo *</Label>
                <Input
                  value={form.full_name}
                  onChange={e => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Seu nome completo"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    onBlur={e => checkVisitorHistory('email', e.target.value)}
                    placeholder="email@exemplo.com"
                  />
                </div>
                <div>
                  <Label>Telefone *</Label>
                  <Input
                    value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value })}
                    onBlur={e => checkVisitorHistory('phone', e.target.value)}
                    placeholder="+258 84 xxx xxxx"
                    required
                  />
                </div>
              </div>

              <div className="space-y-4 py-4 border-y border-border/50 bg-muted/20 -mx-6 px-6">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-base font-semibold">
                    <Camera className="h-4 w-4 text-primary" />
                    Foto do Documento (B.I. / Direto) *
                  </Label>
                  <p className="text-xs text-muted-foreground">Capture uma foto nítida do seu documento de identificação</p>

                  <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed rounded-xl bg-background hover:bg-muted/50 transition-colors">
                    {documentFile ? (
                      <div className="relative w-full aspect-video rounded-lg overflow-hidden border shadow-sm">
                        <img
                          src={URL.createObjectURL(documentFile)}
                          alt="Document Preview"
                          className="w-full h-full object-cover"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="absolute top-2 right-2 shadow-lg"
                          onClick={() => setDocumentFile(null)}
                        >
                          Trocar Foto
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                          <Camera className="h-6 w-6 text-primary" />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-medium">Capture ou Carregue uma Foto</p>
                          <p className="text-xs text-muted-foreground mt-1">Apenas imagens (JPG, PNG)</p>
                        </div>
                        <Input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          id="document-photo"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) setDocumentFile(file);
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full sm:w-auto"
                          onClick={() => document.getElementById('document-photo')?.click()}
                        >
                          <Camera className="mr-2 h-4 w-4" />
                          Selecionar Foto
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <Label>Empresa/Organização</Label>
                <Input
                  value={form.company_name}
                  onChange={e => setForm({ ...form, company_name: e.target.value })}
                  placeholder="Nome da sua empresa (opcional)"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Departamento</Label>
                  <select
                    className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    value={form.department_id}
                    onChange={e => setForm({ ...form, department_id: e.target.value, manager_id: '' })}
                  >
                    <option value="">Selecionar departamento...</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Pessoa a Visitar</Label>
                  <select
                    className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    value={form.manager_id}
                    onChange={handleManagerSelect}
                  >
                    <option value="">Selecionar pessoa...</option>
                    {form.department_id && <option value="auto">⚡ Automático (Menor Carga)</option>}
                    {filteredManagers.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <Label>Motivo da Visita</Label>
                <Textarea
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="Descreva brevemente o motivo da sua visita..."
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    A registar...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Confirmar Registo
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Powered by PortaControl
        </p>
      </div>
    </div>
  );
}