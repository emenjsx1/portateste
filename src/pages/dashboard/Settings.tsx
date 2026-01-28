import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { PlanUpgradeModal } from '@/components/modals/PlanUpgradeModal';
import { useAuth } from '@/hooks/useAuth';
import {
  Building2,
  Save,
  RefreshCw,
  Mail,
  CreditCard,
  Settings as SettingsIcon,
  Users,
  Upload,
  CheckCircle,
  XCircle,
  Crown,
  Zap,
  MessageSquare,
  Globe,
  User,
  Download,
  FileText,
  Key
} from 'lucide-react';

const countryProvinces: any = {
  'Moçambique': ['Cabo Delgado', 'Gaza', 'Inhambane', 'Manica', 'Maputo (Cidade)', 'Maputo', 'Nampula', 'Niassa', 'Sofala', 'Tete', 'Zambézia'],
  'Portugal': ['Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro', 'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Porto', 'Santarém', 'Setúbal', 'Viana do Castelo', 'Vila Real', 'Viseu', 'Açores', 'Madeira'],
  'Brasil': ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'],
  'Angola': ['Bengo', 'Benguela', 'Bié', 'Cabinda', 'Cuando Cubango', 'Cuanza Norte', 'Cuanza Sul', 'Cunene', 'Huambo', 'Huíla', 'Luanda', 'Lunda Norte', 'Lunda Sul', 'Malanje', 'Moxico', 'Namibe', 'Uíge', 'Zaire']
};

// Plans Tab Component
function PlansTab({ companyId, onDownload }: { companyId: string | null, onDownload: (id: string, type: 'invoice' | 'receipt') => void }) {
  const { toast } = useToast();
  const [plans, setPlans] = useState<any[]>([]);
  const [currentPlan, setCurrentPlan] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [payments, setPayments] = useState<any[]>([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null);


  const fetchPayments = async () => {
    if (!companyId) return;
    setInvoicesLoading(true); // Using invoicesLoading for this section as well

    try {
      const sba = supabase as any;
      const [requestsRes, invoicesRes] = await Promise.all([
        sba
          .from('payment_requests')
          .select('*, plans:new_plan_id(name)')
          .eq('company_id', companyId)
          .order('created_at', { ascending: false }),
        sba
          .from('invoices')
          .select('*, plans:plan_id(name)')
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
      ]);

      const requests = requestsRes.data || [];
      const invoices = invoicesRes.data || [];

      // Create a map of payment_request_id -> invoice
      const invoiceByRequestId: Record<string, any> = {};
      invoices.forEach((inv: any) => {
        if (inv.payment_request_id) {
          invoiceByRequestId[inv.payment_request_id] = inv;
        }
      });

      // Filter and Merge
      const combined = [
        ...invoices.map((inv: any) => ({
          ...inv,
          type: 'invoice' as const,
          reference: inv.invoice_number,
          // If we have an invoice, it's already a "Success" state usually
        })),
        ...requests
          .filter((req: any) => !invoiceByRequestId[req.id]) // Skip if we already have an invoice for this
          .map((req: any) => ({
            ...req,
            type: 'request' as const,
            // Requests show '-' for invoice number in the table
          }))
      ].sort((a: any, b: any) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setPayments(combined as any);
    } catch (error) {
      console.error('Error fetching history:', error);
      toast({ title: 'Erro', description: 'Falha ao carregar histórico de pagamentos.', variant: 'destructive' });
    } finally {
      setInvoicesLoading(false);
    }
  };

  useEffect(() => {
    async function fetchPlansAndCurrentPlan() {
      setLoading(true);
      const { data: plansData } = await supabase.from('plans').select('*').order('price');
      setPlans(plansData || []);

      if (companyId) {
        const { data: companyPlan } = await supabase
          .from('company_plans')
          .select('*, plans(*)')
          .eq('company_id', companyId)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (companyPlan?.plans) {
          setCurrentPlan({
            ...companyPlan.plans,
            expires_at: companyPlan.expires_at
          });
        }
      }
      setLoading(false);
    }
    fetchPlansAndCurrentPlan();
  }, [companyId]);

  useEffect(() => {
    if (companyId) {
      fetchPayments();
    }
  }, [companyId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <div className="h-10 w-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        <p className="text-sm text-muted-foreground">A carregar planos...</p>
      </div>
    );
  }

  const planFeatures = (plan: any) => [
    { label: `${plan.visitors_limit === -1 ? 'Ilimitados' : plan.visitors_limit} visitantes`, included: true },
    { label: `${plan.users_limit === -1 ? 'Ilimitados' : plan.users_limit} utilizadores`, included: true },
    { label: `${plan.departments_limit === -1 ? 'Ilimitados' : plan.departments_limit} departamentos`, included: true },
    { label: 'Notificações WhatsApp', included: plan.has_whatsapp },
    { label: 'Campanhas Email', included: plan.has_email_campaigns },
    { label: 'Relatórios avançados', included: plan.has_reports },

  ];

  return (
    <div className="space-y-6">
      {/* Current Plan */}
      {currentPlan && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Crown className="h-6 w-6 text-primary" />
                  <h2 className="text-xl font-bold">Plano {currentPlan.name}</h2>
                  <span className="text-xs px-2 py-1 bg-primary text-white rounded-full">Ativo</span>
                </div>
                <p className="text-muted-foreground mb-4">{currentPlan.description}</p>
                <div className="flex flex-col gap-1 mb-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold">{currentPlan.price.toLocaleString('pt-MZ')}</span>
                    <span className="text-muted-foreground">{currentPlan.currency}/mês</span>
                  </div>
                  {currentPlan.expires_at && (
                    <p className="text-xs text-muted-foreground">
                      Expira em: <span className="font-semibold">{new Date(currentPlan.expires_at).toLocaleDateString('pt-PT')}</span>
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedPlan(null);
                  setUpgradeOpen(true);
                }}
              >
                Gerir Plano
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* All Plans */}
      <div className="grid md:grid-cols-3 gap-4">
        {plans.map(plan => (
          <Card
            key={plan.id}
            className={`border-border/50 ${currentPlan?.id === plan.id ? 'ring-2 ring-primary' : ''}`}
          >
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{plan.name}</span>
                {plan.price === 3500 && (
                  <span className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded-full">Popular</span>
                )}
              </CardTitle>
              <CardDescription>{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold">{plan.price === 0 ? 'Grátis' : plan.price.toLocaleString('pt-MZ')}</span>
                {plan.price > 0 && <span className="text-muted-foreground text-sm">{plan.currency}/mês</span>}
              </div>
              <div className="space-y-2">
                {planFeatures(plan).map((feature, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    {feature.included ? (
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    )}
                    <span className={feature.included ? '' : 'text-muted-foreground'}>{feature.label}</span>
                  </div>
                ))}
              </div>
              {currentPlan?.id !== plan.id && plan.price > 0 && (
                <Button
                  variant={plan.price > (currentPlan?.price || 0) ? 'default' : 'outline'}
                  className="w-full"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setUpgradeOpen(true);
                  }}
                >
                  {plan.price > (currentPlan?.price || 0) ? 'Fazer Upgrade' : 'Fazer Downgrade'}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Billing History */}
      <Card className="border-border/50 shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/30">
          <CardTitle className="text-lg">Histórico de Faturação</CardTitle>
          <CardDescription>Consulte as suas faturas e estados de pagamento</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                <tr>
                  <th className="px-6 py-4">Fatura</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4">Plano</th>
                  <th className="px-6 py-4">Método</th>
                  <th className="px-6 py-4">Referência</th>
                  <th className="px-6 py-4">Montante</th>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoicesLoading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      A carregar histórico...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      Nenhum registo encontrado.
                    </td>
                  </tr>
                ) : (
                  payments.map((payment: any) => (
                    <tr key={payment.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-medium">{payment.invoice_number || '-'}</span>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-xs">
                        {new Date(payment.created_at).toLocaleDateString('pt-PT')}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {(payment.plans as any)?.name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 capitalize font-medium text-xs">
                        {(() => {
                          const methods: Record<string, string> = {
                            transfer: 'Transferência',
                            mpesa: 'M-Pesa',
                            emola: 'e-Mola',
                            card: 'Cartão',
                            cash: 'Dinheiro',
                          };
                          return methods[payment.payment_method] || payment.payment_method || '-';
                        })()}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[10px] font-mono text-muted-foreground uppercase">{payment.reference || payment.payment_reference || '-'}</span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-xs whitespace-nowrap">
                        {new Intl.NumberFormat('pt-MZ', { style: 'currency', currency: 'MZN' }).format(payment.amount)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${payment.status === 'paid' || payment.status === 'approved'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-700'
                          }`}>
                          {(payment.status === 'paid' || payment.status === 'approved') ? 'Sucesso' : 'Pendente'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => onDownload(payment.invoice_id || payment.id, 'invoice')} title="Baixar Fatura">
                            <Download className="h-4 w-4" />
                          </Button>
                          {(payment.status === 'paid' || payment.status === 'approved' || payment.status === 'success' || payment.status === 'completed') && (
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => onDownload(payment.invoice_id || payment.id, 'receipt')} title="Baixar Recibo">
                              <FileText className="h-4 w-4 text-primary" />
                            </Button>
                          )}
                          {payment.type === 'request' && payment.proof_url && (
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => window.open(payment.proof_url, '_blank')} title="Ver Comprovante">
                              <Download className="h-4 w-4 text-blue-500" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Upgrade CTA */}
      {currentPlan?.name !== 'Enterprise' && (
        <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-900 flex items-center justify-center">
                <Zap className="h-6 w-6 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Precisa de mais recursos?</h3>
                <p className="text-sm text-muted-foreground">
                  Faça upgrade para o plano Enterprise e tenha acesso a visitantes ilimitados e suporte dedicado.
                </p>
              </div>
              <Button
                className="bg-amber-600 hover:bg-amber-700"
                onClick={() => window.location.href = 'mailto:comercial@portalcontrol.com?subject=Pedido%20de%20Plano%20Personalizado%20-%20PortaControl'}
              >
                Falar com Vendas
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <PlanUpgradeModal
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        preSelectedPlan={selectedPlan}
      />
    </div>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [profile, setProfile] = useState({ full_name: '', phone: '', avatar_url: '' });
  const [company, setCompany] = useState({
    name: '',
    cnpj: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    city: '',
    province: '',
    country: 'Moçambique',
    logo_url: ''
  });

  const handleDownload = async (invoiceId: string, type: 'invoice' | 'receipt') => {
    try {
      // Use fetch directly to ensure JWT token is included correctly
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(`${supabaseUrl}/functions/v1/get-billing-document`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || supabaseAnonKey}`,
          'apikey': supabaseAnonKey
        },
        body: JSON.stringify({ invoiceId, type })
      });

      const responseText = await response.text();
      console.log('Response status:', response.status);
      console.log('Response text (first 500 chars):', responseText.substring(0, 500));

      if (!response.ok) {
        let errorMessage = `Erro ${response.status}: ${response.statusText}`;
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          // Not JSON, use text as error message
          errorMessage = responseText.substring(0, 200) || errorMessage;
        }
        throw new Error(errorMessage);
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse response as JSON:', parseError);
        console.error('Raw response:', responseText);
        throw new Error(`Servidor retornou resposta inválida: ${responseText.substring(0, 200)}`);
      }

      // Check if HTML fallback is available first (even if success is false)
      if (data?.fallback_html || data?.html_available || (data?.success === false && data?.fallback_html)) {
        // Fallback: open HTML in new window with print dialog if PDF generation failed
        console.log('PDF generation unavailable, but HTML is available. Opening HTML in new window with print dialog.');
        const htmlContent = data.fallback_html || data.html || '';
        
        // Open HTML in new window and trigger print dialog
        const newWindow = window.open('', '_blank');
        if (newWindow) {
          newWindow.document.write(htmlContent);
          newWindow.document.close();
          newWindow.focus();
          // Trigger print dialog automatically
          setTimeout(() => {
            newWindow.print();
          }, 500);
          
          toast({
            title: 'Aviso',
            description: 'Não foi possível gerar PDF. Abrindo documento em HTML. Use o diálogo de impressão para salvar como PDF.',
            variant: 'default'
          });
        } else {
          // Fallback if popup is blocked: download HTML
          const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
          const htmlUrl = window.URL.createObjectURL(htmlBlob);
          const a = document.createElement('a');
          a.href = htmlUrl;
          a.download = (data.filename || `documento`).replace('.pdf', '.html');
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(htmlUrl);
          
          toast({
            title: 'Popup bloqueado',
            description: 'O navegador bloqueou o popup. O documento HTML foi baixado. Abra o arquivo e imprima para PDF (Ctrl+P).',
            variant: 'destructive'
          });
        }
        return; // Exit early, HTML was opened
      }

      // Only throw error if no fallback HTML was available
      if (data?.success === false && !data?.fallback_html && !data?.html_available) {
        const errorMessage = data.error || data.message || 'Falha ao gerar documento';
        throw new Error(errorMessage);
      }

      if (data?.pdf) {
        // Convert base64 to blob and download PDF
        const byteCharacters = atob(data.pdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = data.filename || `documento.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast({ title: 'Sucesso', description: 'Documento descarregado com sucesso.', variant: 'default' });
      } else {
        throw new Error('Nenhum documento foi retornado pelo servidor.');
      }
    } catch (error: any) {
      console.error('Error downloading document:', error);
      const errorMessage = error?.message || 'Erro ao descarregar documento. Por favor, tente mais tarde.';
      toast({ 
        title: 'Erro', 
        description: errorMessage, 
        variant: 'destructive' 
      });
    }
  };
  const [logoUploading, setLogoUploading] = useState(false);
  const [smtp, setSmtp] = useState({
    host: '',
    port: '587',
    username: '',
    password: '',
    from_email: '',
    from_name: '',
    use_tls: true
  });
  const [visitSettings, setVisitSettings] = useState({
    require_document: true,
    auto_checkout: false,
    max_visit_hours: 8
  });
  const [whatsappInstances, setWhatsappInstances] = useState<any[]>([]);
  const [newInstance, setNewInstance] = useState('');
  const [isInstanceDialogOpen, setIsInstanceDialogOpen] = useState(false);
  const [instanceLoading, setInstanceLoading] = useState(false);
  const [planName, setPlanName] = useState<string>('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const { toast } = useToast();

  const changePassword = async () => {
    if (!password || password !== confirmPassword) {
      toast({ title: 'Erro', description: 'As senhas não coincidem ou estão vazias.', variant: 'destructive' });
      return;
    }
    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Sucesso', description: 'Senha atualizada com sucesso.' });
      setPassword('');
      setConfirmPassword('');
    }
    setUpdatingPassword(false);
  };

  const tabs = [
    { id: 'profile', name: 'Meu Perfil', icon: User },
    { id: 'general', name: 'Dados da Empresa', icon: Building2 },
    { id: 'smtp', name: 'Email SMTP', icon: Mail },
    { id: 'departments', name: 'Departamentos', icon: Building2, link: '/dashboard/departments' },
    { id: 'users', name: 'Utilizadores', icon: Users, link: '/dashboard/users' },
    { id: 'plans', name: 'Plano', icon: CreditCard },
  ];

  useEffect(() => {
    async function fetchData() {
      if (!user) return;

      const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (profileData) {
        setProfile({
          full_name: profileData.full_name || '',
          phone: profileData.phone || '',
          avatar_url: profileData.avatar_url || ''
        });
        setCompanyId(profileData.company_id);

        if (profileData.company_id) {
          const { data: companyData } = await supabase.from('companies').select('*').eq('id', profileData.company_id).maybeSingle() as any;
          if (companyData) {
            setCompany({
              name: companyData.name || '',
              cnpj: companyData.cnpj || '',
              address: companyData.address || '',
              phone: companyData.phone || '',
              email: companyData.email || '',
              website: companyData.website || '',
              city: companyData.city || '',
              province: companyData.province || '',
              country: companyData.country || 'Moçambique',
              logo_url: companyData.logo_url || ''
            });

            setVisitSettings({
              require_document: companyData.require_document || false,
              auto_checkout: companyData.auto_checkout || false,
              max_visit_hours: companyData.max_visit_hours || 24
            });
          }

          const { data: instances } = await supabase.from('whatsapp_instances').select('*').eq('company_id', profileData.company_id);
          setWhatsappInstances(instances || []);

          // Load SMTP settings
          const { data: smtpData } = await supabase.from('smtp_settings').select('*').eq('company_id', profileData.company_id).maybeSingle();
          if (smtpData) {
            setSmtp({
              host: smtpData.host || '',
              port: smtpData.port?.toString() || '587',
              username: smtpData.username || '',
              password: smtpData.password || '',
              from_email: smtpData.from_email || '',
              from_name: smtpData.from_name || '',
              use_tls: smtpData.use_tls ?? true
            });
          }

          // Load Active Plan
          const { data: planData } = await supabase
            .from('company_plans')
            .select('plans(name)')
            .eq('company_id', profileData.company_id)
            .eq('status', 'active')
            .maybeSingle();

          if (planData?.plans) {
            // @ts-ignore
            setPlanName(planData.plans.name);
          }
        }
      }
      setLoading(false);
    }
    fetchData();
  }, [user]);

  // Process URL parameters for QR code downloads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const downloadInvoice = urlParams.get('downloadInvoice');
    const type = urlParams.get('type') as 'invoice' | 'receipt' | null;
    
    if (downloadInvoice && type && (type === 'invoice' || type === 'receipt') && companyId && !loading) {
      // Switch to plans tab if not already there
      setActiveTab('plans');
      
      // Wait a bit for tab to render, then trigger download
      const timer = setTimeout(() => {
        handleDownload(downloadInvoice, type);
        // Clean up URL parameters after download
        window.history.replaceState({}, '', window.location.pathname);
      }, 1200); // Delay to ensure PlansTab is mounted and rendered
      
      return () => clearTimeout(timer);
    }
  }, [companyId, loading]); // Run when companyId is available and loading is complete

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!event.target.files || event.target.files.length === 0 || !user) return;

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}.${fileExt}`;
      const filePath = `${fileName}`;

      setSaving(true);

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setProfile(prev => ({ ...prev, avatar_url: publicUrl }));

      // Persist to database immediately
      await supabase.from('profiles').update({
        avatar_url: publicUrl
      }).eq('id', user.id);

      toast({ title: 'Foto de perfil carregada com sucesso!' });

    } catch (error: any) {
      console.error('Avatar upload error:', error);
      toast({ title: 'Erro ao carregar foto', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!event.target.files || event.target.files.length === 0 || !companyId) return;

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${companyId}.${fileExt}`;
      const filePath = `${fileName}`;

      setLogoUploading(true);

      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(filePath);

      setCompany(prev => ({ ...prev, logo_url: publicUrl }));

      // Persist to database immediately
      const { error: companyUpdateError } = await supabase.from('companies').update({
        logo_url: publicUrl
      }).eq('id', companyId);
      if (companyUpdateError) throw companyUpdateError;

      toast({ title: 'Logotipo carregado com sucesso!' });

    } catch (error: any) {
      console.error('Logo upload error:', error);
      toast({ title: 'Erro ao carregar logotipo', description: error.message, variant: 'destructive' });
    } finally {
      setLogoUploading(false);
    }
  };

  const saveCompany = async () => {
    setSaving(true);
    if (!companyId) {
      const { data, error } = await supabase.from('companies').insert([{
        name: company.name,
        cnpj: company.cnpj,
        address: company.address,
        phone: company.phone,
        email: company.email,
        website: company.website || null,
        city: company.city || null,
        province: company.province,
        country: company.country
      }]).select().maybeSingle() as any;

      if (error) {
        toast({ title: 'Erro', description: 'Falha ao criar empresa', variant: 'destructive' });
      } else {
        await supabase.from('profiles').update({ company_id: data.id }).eq('id', user?.id);
        setCompanyId(data.id);
        toast({ title: 'Empresa criada com sucesso!' });
      }
    } else {
      const { error } = await supabase.from('companies').update({
        name: company.name,
        cnpj: company.cnpj,
        address: company.address,
        phone: company.phone,
        email: company.email,
        website: company.website,
        logo_url: company.logo_url,
        city: company.city || null,
        province: company.province,
        country: company.country,
        require_document: visitSettings.require_document,
        auto_checkout: visitSettings.auto_checkout,
        max_visit_hours: visitSettings.max_visit_hours
      }).eq('id', companyId);

      if (error) {
        toast({ title: 'Erro', description: 'Falha ao guardar', variant: 'destructive' });
      } else {
        toast({ title: 'Configurações guardadas' });
      }
    }
    setSaving(false);
  };

  const addWhatsappInstance = async () => {
    if (!companyId || !newInstance.trim()) return;

    // Verificar se já existe uma instância para esta empresa
    const { data: existingInstances } = await supabase
      .from('whatsapp_instances')
      .select('id')
      .eq('company_id', companyId);

    if (existingInstances && existingInstances.length >= 1) {
      toast({
        title: 'Limite atingido',
        description: 'Apenas 1 instância WhatsApp é permitida por conta. Remova a instância existente para criar uma nova.',
        variant: 'destructive'
      });
      return;
    }

    const { error } = await supabase.from('whatsapp_instances').insert([{
      company_id: companyId,
      instance_name: newInstance,
      status: 'disconnected'
    }]);

    if (error) {
      toast({
        title: 'Erro',
        description: error.message || 'Falha ao criar instância',
        variant: 'destructive'
      });
    } else {
      toast({ title: 'Instância criada com sucesso!' });
      setNewInstance('');
      setIsInstanceDialogOpen(false);
      const { data } = await supabase.from('whatsapp_instances').select('*').eq('company_id', companyId);
      setWhatsappInstances(data || []);
    }
  };

  const deleteInstance = async (id: string) => {
    await supabase.from('whatsapp_instances').delete().eq('id', id);
    setWhatsappInstances(prev => prev.filter(i => i.id !== id));
    toast({ title: 'Instância removida' });
  };

  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [isTestEmailDialogOpen, setIsTestEmailDialogOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  const saveSmtp = async () => {
    if (!companyId) {
      toast({ title: 'Erro', description: 'Sem empresa associada', variant: 'destructive' });
      return;
    }
    if (!smtp.from_name && !smtp.host) {
      toast({ title: 'Erro', description: 'Preencha pelo menos o Nome do Remetente para identificação.', variant: 'destructive' });
      return;
    }

    setSavingSmtp(true);

    // Check if SMTP settings already exist for this company
    const { data: existing } = await supabase
      .from('smtp_settings')
      .select('id')
      .eq('company_id', companyId)
      .maybeSingle();

    let error;
    if (existing) {
      const result = await supabase.from('smtp_settings').update({
        host: smtp.host,
        port: parseInt(smtp.port),
        username: smtp.username,
        password: smtp.password,
        from_email: smtp.from_email,
        from_name: smtp.from_name,
        use_tls: smtp.use_tls,
        updated_at: new Date().toISOString()
      }).eq('company_id', companyId);
      error = result.error;
    } else {
      const result = await supabase.from('smtp_settings').insert([{
        company_id: companyId,
        host: smtp.host,
        port: parseInt(smtp.port),
        username: smtp.username,
        password: smtp.password,
        from_email: smtp.from_email,
        from_name: smtp.from_name,
        use_tls: smtp.use_tls
      }]);
      error = result.error;
    }

    if (error) {
      console.error('SMTP save error details:', error);
      toast({ title: 'Erro', description: `Falha ao guardar configurações SMTP: ${error.message}`, variant: 'destructive' });
    } else {
      toast({ title: 'Sucesso', description: 'Configurações SMTP guardadas' });
    }
    setSavingSmtp(false);
  };

  const saveProfile = async () => {
    try {
      setSaving(true);
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          phone: profile.phone,
          avatar_url: profile.avatar_url
        })
        .eq('id', user?.id);

      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Perfil atualizado com sucesso.' });
    } catch (error) {
      toast({ title: 'Erro', description: 'Erro ao atualizar perfil.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const testSmtpConnection = async () => {
    if (!smtp.from_name && !smtp.host) {
      toast({ title: 'Erro', description: 'Configure pelo menos o Nome do Remetente primeiro', variant: 'destructive' });
      return;
    }

    setTestEmail(user?.email || smtp.from_email || '');
    setIsTestEmailDialogOpen(true);
  };

  const confirmTestSmtpConnection = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      toast({ title: 'Erro', description: 'Por favor, insira um email válido', variant: 'destructive' });
      return;
    }

    setIsTestEmailDialogOpen(false);
    setTestingSmtp(true);

    try {
      // Build request body, only including fields that have values
      const requestBody: any = {
        to_email: testEmail,
        company_id: companyId
      };

      // Add optional fields only if they exist
      if (smtp.from_name) requestBody.from_name = smtp.from_name;
      if (smtp.from_email) requestBody.from_email = smtp.from_email;
      if (smtp.host) {
        // Corrigir typo comum: "stmp" -> "smtp" antes de enviar
        let hostValue = smtp.host;
        if (hostValue.includes('stmp.') && !hostValue.includes('smtp.')) {
          hostValue = hostValue.replace(/stmp\./g, 'smtp.');
        }
        requestBody.host = hostValue;
      }
      if (smtp.port) requestBody.port = parseInt(smtp.port);
      if (smtp.username) requestBody.username = smtp.username;
      if (smtp.password) requestBody.password = smtp.password;
      if (smtp.use_tls !== undefined) requestBody.use_tls = smtp.use_tls;

      // Try to invoke the function
      let data, error;
      try {
        const result = await supabase.functions.invoke('test-smtp', {
          body: requestBody
        });
        data = result.data;
        error = result.error;
      } catch (invokeErr: any) {
        console.error('SMTP test invoke exception:', invokeErr);
        error = invokeErr;
      }

      if (error) {
        console.error('SMTP test function error:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
        
        // Try to extract error message from error context
        let errorMessage = error.message || 'Erro ao chamar função de teste SMTP';
        
        // Try multiple ways to extract the real error message
        if (error.context?.body) {
          try {
            const errorBody = typeof error.context.body === 'string' 
              ? JSON.parse(error.context.body) 
              : error.context.body;
            console.log('Error body from context:', errorBody);
            if (errorBody.error) {
              errorMessage = errorBody.error;
            } else if (errorBody.message) {
              errorMessage = errorBody.message;
            }
          } catch (e) {
            console.error('Error parsing error body:', e);
          }
        }
        
        // If still generic error, try to fetch the error response directly
        if (errorMessage.includes('non-2xx') || errorMessage.includes('Edge Function')) {
          try {
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
            
            console.log('Attempting direct fetch to get error details...');
            if (supabaseUrl && token) {
              const response = await fetch(`${supabaseUrl}/functions/v1/test-smtp`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
                  'apikey': anonKey || ''
                },
                body: JSON.stringify(requestBody)
              });
              
              console.log('Direct fetch response status:', response.status);
              
              if (!response.ok) {
                const errorData = await response.json().catch(async () => {
                  // Try to get text if JSON fails
                  const text = await response.text().catch(() => '');
                  try {
                    return JSON.parse(text);
                  } catch {
                    return { error: text || `HTTP ${response.status}` };
                  }
                });
                
                console.log('Error data from direct fetch:', errorData);
                
                if (errorData.error) {
                  errorMessage = errorData.error;
                } else if (errorData.message) {
                  errorMessage = errorData.message;
                } else if (errorData.details) {
                  errorMessage = errorData.details;
                } else if (typeof errorData === 'string') {
                  errorMessage = errorData;
                }
              }
            }
          } catch (fetchErr) {
            console.error('Error fetching error details:', fetchErr);
          }
        }
        
        throw new Error(errorMessage);
      }

      if (data?.success) {
        toast({
          title: 'Sucesso!',
          description: `Email de teste enviado para ${testEmail}`
        });
      } else {
        const errorMsg = data?.error || data?.details || 'Erro ao conectar ao servidor SMTP. Verifique as credenciais.';
        console.error('SMTP test failed:', data);
        throw new Error(errorMsg);
      }
    } catch (error: any) {
      console.error('SMTP test error:', error);
      const errorMessage = error?.message || error?.toString() || 'Não foi possível ligar ao servidor SMTP.';
      toast({
        title: 'Falha na Ligação SMTP',
        description: errorMessage,
        variant: 'destructive'
      });
    }

    setTestingSmtp(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <SettingsIcon className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Configurações da Empresa</h1>
      </div>

      <div className="grid lg:grid-cols-[250px_1fr] gap-6">
        {/* Sidebar Tabs */}
        <div className="space-y-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => tab.link ? window.location.href = tab.link : setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors ${activeTab === tab.id
                ? 'bg-primary text-white'
                : 'hover:bg-muted text-foreground'
                }`}
            >
              <tab.icon className="h-5 w-5" />
              <span className="font-medium">{tab.name}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div>
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <Card className="border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    Meu Perfil
                  </CardTitle>
                  <CardDescription>Gerir as suas informações pessoais</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center gap-6 mb-6">
                    <div className="relative group">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt="Foto de Perfil"
                          className="h-24 w-24 object-cover rounded-full border-2 border-primary/20"
                        />
                      ) : (
                        <div className="h-24 w-24 rounded-full border-2 border-dashed border-muted-foreground/30 bg-muted flex items-center justify-center">
                          <User className="h-10 w-10 text-muted-foreground/50" />
                        </div>
                      )}
                      <label className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-[10px] text-center py-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer rounded-b-full">
                        Alterar
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                        />
                      </label>
                    </div>
                    <div>
                      <h4 className="font-medium">{profile.full_name || 'Utilizador'}</h4>
                      <p className="text-sm text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Completo</Label>
                      <Input
                        value={profile.full_name}
                        onChange={e => setProfile({ ...profile, full_name: e.target.value })}
                        placeholder="Seu nome completo"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input value={user?.email || ''} disabled className="bg-muted" />
                      <p className="text-[10px] text-muted-foreground mt-1">O email não pode ser alterado.</p>
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input
                        value={profile.phone}
                        onChange={e => setProfile({ ...profile, phone: e.target.value })}
                        placeholder="+258 84 123 4567"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Plano Atual</Label>
                      <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-input bg-muted text-muted-foreground">
                        <Crown className="h-4 w-4 text-amber-500" />
                        <span className="font-medium text-foreground">{planName || 'Gratuito'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={saveProfile} disabled={saving} className="bg-primary">
                      <Save className="mr-2 h-4 w-4" />
                      {saving ? 'A guardar...' : 'Atualizar Perfil'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="h-5 w-5 text-primary" />
                    Alterar Senha
                  </CardTitle>
                  <CardDescription>Mantenha a sua conta segura atualizando regularmente a sua senha</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nova Senha</Label>
                      <Input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="********"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Confirmar Nova Senha</Label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="********"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={changePassword} disabled={updatingPassword} variant="outline" className="border-primary text-primary hover:bg-primary hover:text-white transition-all">
                      <RefreshCw className={`mr-2 h-4 w-4 ${updatingPassword ? 'animate-spin' : ''}`} />
                      {updatingPassword ? 'A atualizar...' : 'Atualizar Senha'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'general' && (
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle>Informações da Empresa</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-6 mb-6">
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt="Logo da Empresa"
                      className="h-24 w-24 object-contain rounded-lg border bg-white"
                    />
                  ) : (
                    <div className="h-24 w-24 rounded-lg border bg-muted flex items-center justify-center">
                      <Upload className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="logo-upload" className="cursor-pointer">
                      <div className="h-24 w-full border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center gap-2 hover:bg-muted/50 transition-colors">
                        <Upload className="h-6 w-6 text-muted-foreground" />
                        <span className="text-sm font-medium text-primary">Carregar Logotipo</span>
                        <p className="text-xs text-muted-foreground">PNG ou JPG até 2MB</p>
                      </div>
                      <Input
                        id="logo-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                        disabled={logoUploading}
                      />
                    </Label>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label>Nome da Empresa *</Label>
                    <Input
                      value={company.name}
                      onChange={e => setCompany({ ...company, name: e.target.value })}
                      placeholder="Nome da empresa"
                    />
                  </div>
                  <div>
                    <Label>Website</Label>
                    <Input
                      value={company.website}
                      onChange={e => setCompany({ ...company, website: e.target.value })}
                      placeholder="https://www.suaempresa.com"
                    />
                  </div>
                  <div>
                    <Label>Telefone Principal</Label>
                    <div className="flex gap-2">
                      <select className="w-20 h-10 px-2 rounded-md border border-input bg-background">
                        <option>+258</option>
                        <option>+351</option>
                        <option>+55</option>
                      </select>
                      <Input
                        value={company.phone}
                        onChange={e => setCompany({ ...company, phone: e.target.value })}
                        placeholder="84 xxx xxxx"
                        className="flex-1"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Email de Contacto</Label>
                    <Input
                      type="email"
                      value={company.email}
                      onChange={e => setCompany({ ...company, email: e.target.value })}
                      placeholder="contacto@suaempresa.com"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Morada Completa</Label>
                    <Textarea
                      value={company.address}
                      onChange={e => setCompany({ ...company, address: e.target.value })}
                      placeholder="Rua, número, bairro..."
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label>País</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      value={company.country}
                      onChange={e => {
                        const newCountry = e.target.value;
                        setCompany({
                          ...company,
                          country: newCountry,
                          province: countryProvinces[newCountry] ? countryProvinces[newCountry][0] : ''
                        });
                      }}
                    >
                      <option>Moçambique</option>
                      <option>Portugal</option>
                      <option>Brasil</option>
                      <option>Angola</option>
                    </select>
                  </div>
                  <div>
                    <Label>Província / Estado</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      value={company.province}
                      onChange={e => setCompany({ ...company, province: e.target.value })}
                    >
                      {(countryProvinces[company.country] || []).map((p: string) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Cidade</Label>
                    <Input
                      value={company.city}
                      onChange={e => setCompany({ ...company, city: e.target.value })}
                      placeholder="Cidade / Vila"
                    />
                  </div>
                  <div>
                    <Label>NUIT / Número Fiscal</Label>
                    <Input
                      value={company.cnpj}
                      onChange={e => setCompany({ ...company, cnpj: e.target.value })}
                      placeholder="400123456"
                    />
                  </div>
                </div>


                {/* Visit Settings */}
                <div className="pt-4 border-t">
                  <h3 className="font-semibold mb-4">Configurações de Visita</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Exigir Documento</p>
                        <p className="text-sm text-muted-foreground">Obrigar visitantes a informar documento de identificação</p>
                      </div>
                      <Switch
                        checked={visitSettings.require_document}
                        onCheckedChange={v => setVisitSettings({ ...visitSettings, require_document: v })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Check-out Automático</p>
                        <p className="text-sm text-muted-foreground">Fazer check-out automático após o tempo limite</p>
                      </div>
                      <Switch
                        checked={visitSettings.auto_checkout}
                        onCheckedChange={v => setVisitSettings({ ...visitSettings, auto_checkout: v })}
                      />
                    </div>
                    <div>
                      <Label>Tempo Máximo de Visita (horas)</Label>
                      <Input
                        type="number"
                        value={visitSettings.max_visit_hours}
                        onChange={e => setVisitSettings({ ...visitSettings, max_visit_hours: parseInt(e.target.value) })}
                        className="w-24"
                      />
                    </div>
                  </div>
                </div>

                <Button onClick={saveCompany} disabled={saving} className="bg-primary">
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? 'A guardar...' : 'Salvar Configurações'}
                </Button>
              </CardContent>
            </Card>
          )}

          {activeTab === 'smtp' && (
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-primary" />
                  Configuração de Email SMTP
                </CardTitle>
                <CardDescription>Configure o servidor para envio automático de emails</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-muted/30 p-4 rounded-lg border border-border/50 space-y-4">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Branding e Identidade (White Label)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Configure como os seus visitantes verão as mensagens. Se não configurar um servidor próprio abaixo, o sistema usará o servidor global mas manterá a sua identidade.
                  </p>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Nome do Remetente</Label>
                      <Input
                        value={smtp.from_name}
                        onChange={e => setSmtp({ ...smtp, from_name: e.target.value })}
                        placeholder="Ex: Recepção PortaControl"
                      />
                    </div>
                    <div>
                      <Label>Email de Resposta (Reply-To)</Label>
                      <Input
                        value={smtp.from_email}
                        onChange={e => setSmtp({ ...smtp, from_email: e.target.value })}
                        placeholder="Ex: contacto@suaempresa.com"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    Servidor SMTP Personalizado (Opcional)
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Servidor SMTP</Label>
                      <Input
                        value={smtp.host}
                        onChange={e => {
                          let hostValue = e.target.value;
                          // Corrigir typo comum: "stmp" -> "smtp"
                          if (hostValue.includes('stmp.') && !hostValue.includes('smtp.')) {
                            hostValue = hostValue.replace(/stmp\./g, 'smtp.');
                          }
                          setSmtp({ ...smtp, host: hostValue });
                        }}
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div>
                      <Label>Porta</Label>
                      <Input
                        value={smtp.port}
                        onChange={e => setSmtp({ ...smtp, port: e.target.value })}
                        placeholder="587"
                      />
                    </div>
                    <div>
                      <Label>Utilizador/Email</Label>
                      <Input
                        value={smtp.username}
                        onChange={e => setSmtp({ ...smtp, username: e.target.value })}
                        placeholder="seu@email.com"
                      />
                    </div>
                    <div>
                      <Label>Senha</Label>
                      <Input
                        type="password"
                        value={smtp.password}
                        onChange={e => setSmtp({ ...smtp, password: e.target.value })}
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Usar TLS/SSL</p>
                    <p className="text-sm text-muted-foreground">Conexão segura (recomendado)</p>
                  </div>
                  <Switch
                    checked={smtp.use_tls}
                    onCheckedChange={v => setSmtp({ ...smtp, use_tls: v })}
                  />
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" onClick={testSmtpConnection} disabled={testingSmtp}>
                    <RefreshCw className={`mr-2 h-4 w-4 ${testingSmtp ? 'animate-spin' : ''}`} />
                    {testingSmtp ? 'A testar...' : 'Testar Conexão'}
                  </Button>
                  <Button className="bg-primary" onClick={saveSmtp} disabled={savingSmtp}>
                    <Save className="mr-2 h-4 w-4" />
                    {savingSmtp ? 'A guardar...' : 'Guardar SMTP'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'plans' && (
            <PlansTab companyId={companyId} onDownload={handleDownload} />
          )}

        </div>
      </div>

      {/* Test Email Dialog */}
      <Dialog open={isTestEmailDialogOpen} onOpenChange={setIsTestEmailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar Email de Teste</DialogTitle>
            <DialogDescription>
              Para qual email deseja enviar o teste?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Email de Destino</Label>
              <Input
                type="email"
                value={testEmail}
                onChange={e => setTestEmail(e.target.value)}
                placeholder="email@exemplo.com"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsTestEmailDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={confirmTestSmtpConnection} disabled={testingSmtp}>
                {testingSmtp ? 'A enviar...' : 'Enviar Teste'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
