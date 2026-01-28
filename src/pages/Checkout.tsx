import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import {
  Shield,
  Check,
  CreditCard,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  Building2,
  Loader2,
  LogOut
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import portacontrolLogo from '@/assets/portacontrol-logo.png';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '@/hooks/useCurrency';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CurrencySelector } from '@/components/CurrencySelector';

const countryProvinces: any = {
  'Moçambique': ['Cabo Delgado', 'Gaza', 'Inhambane', 'Manica', 'Maputo (Cidade)', 'Maputo', 'Nampula', 'Niassa', 'Sofala', 'Tete', 'Zambézia'],
  'Portugal': ['Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro', 'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Porto', 'Santarém', 'Setúbal', 'Viana do Castelo', 'Vila Real', 'Viseu', 'Açores', 'Madeira'],
  'Brasil': ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'],
  'Angola': ['Bengo', 'Benguela', 'Bié', 'Cabinda', 'Cuando Cubango', 'Cuanza Norte', 'Cuanza Sul', 'Cunene', 'Huambo', 'Huíla', 'Luanda', 'Lunda Norte', 'Lunda Sul', 'Malanje', 'Moxico', 'Namibe', 'Uíge', 'Zaire']
};

interface Plan {
  id: string;
  name: string;
  name_en?: string;
  price: number;
  price_usd?: number;
  price_eur?: number;
  price_brl?: number;
  price_zar?: number;
  currency: string;
  description: string | null;
  description_en?: string | null;
  visitors_limit: number | null;
  users_limit: number | null;
  departments_limit: number | null;
  has_whatsapp: boolean;
  has_reports: boolean;
  has_email_campaigns: boolean;
  has_api: boolean;
}

export default function Checkout() {
  const { t, i18n } = useTranslation();
  const { formatPrice, getPrice, currency, convertToMZN } = useCurrency();
  const { user, isSuperAdmin, roleLoading, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [step, setStep] = useState<number>(1);
  const [billingInfo, setBillingInfo] = useState({
    companyName: '',
    address: '',
    city: '',
    nuit: '',
    phone: '',
    country: 'Moçambique',
    province: ''
  });
  const [paymentMethod, setPaymentMethod] = useState<string>(currency === 'MZN' ? 'mpesa' : 'card');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [createdCompanyId, setCreatedCompanyId] = useState<string | null>(null);
  const [successDialog, setSuccessDialog] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [redirecting, setRedirecting] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<{
    methods: { mpesa: boolean; emola: boolean; card: boolean }
  } | null>(null);

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const calculateTotal = (price: number) => {
    if (!appliedCoupon) return price;
    if (appliedCoupon.discount_type === 'percentage') {
      return price * (1 - appliedCoupon.discount_value / 100);
    } else {
      return Math.max(0, price - appliedCoupon.discount_value);
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      // @ts-ignore - coupons table might not be in the generated types yet
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', couponCode.toUpperCase())
        .single();

      const coupon = data as any;

      if (error || !coupon) {
        setCouponError('Cupom inválido ou não encontrado.');
        setAppliedCoupon(null);
        return;
      }

      if (!coupon.is_active) {
        setCouponError('Este cupom está inativo.');
        setAppliedCoupon(null);
        return;
      }

      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        setCouponError('Este cupom expirou.');
        setAppliedCoupon(null);
        return;
      }

      if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
        setCouponError('Limite de uso deste cupom atingido.');
        setAppliedCoupon(null);
        return;
      }

      setAppliedCoupon(coupon);
      toast({
        title: "Cupom aplicado!",
        description: `Desconto de ${coupon.discount_type === 'percentage' ? coupon.discount_value + '%' : coupon.discount_value + ' MZN'} aplicado.`,
      });

    } catch (err) {
      console.error('Error applying coupon:', err);
      setCouponError('Erro ao aplicar cupom.');
    } finally {
      setCouponLoading(false);
    }
  };

  useEffect(() => {
    if (currency !== 'MZN') {
      setPaymentMethod('card');
    }
  }, [currency]);

  useEffect(() => {
    fetchPlans();
    fetchPaymentConfig();
    fetchExistingCompany();
  }, [user]);

  useEffect(() => {
    if (!authLoading && !roleLoading && isSuperAdmin) {
      navigate('/super-admin');
    }
  }, [isSuperAdmin, authLoading, roleLoading, navigate]);

  const fetchExistingCompany = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.company_id) {
        setCreatedCompanyId(profile.company_id);

        const { data: company } = await supabase
          .from('companies')
          .select('*')
          .eq('id', profile.company_id)
          .single();

        if (company) {
          setBillingInfo({
            companyName: company.name || '',
            address: company.address || '',
            city: company.city || '',
            nuit: company.cnpj || '',
            phone: company.phone || '',
            country: company.country || 'Moçambique',
            province: (company as any).province || ''
          });

          // If we have a company and a plan is pre-selected, go to step 3 (Payment)
          const planId = new URLSearchParams(window.location.search).get('plan');
          if (planId) {
            setStep(3);
          } else {
            setStep(1);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching existing company:', error);
    }
  };

  const fetchPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .eq('is_active', true)
        .order('price');

      if (error) throw error;
      const plansData = data || [];
      setPlans(plansData);

      const planId = new URLSearchParams(window.location.search).get('plan');
      if (planId) {
        const preSelected = plansData.find((p: any) => p.id === planId);
        if (preSelected) setSelectedPlan(preSelected);
      }
    } catch (error) {
      console.error('Error fetching plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentConfig = async () => {
    try {
      const { data } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'debito_config')
        .maybeSingle();

      if (data?.value) {
        setPaymentConfig(data.value as any);
      }
    } catch (error) {
      console.error('Error fetching payment config:', error);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPlan || !user || submitting) return;

    setSubmitting(true);
    setCheckoutStatus('processing');

    let isSuccessGlobal = false;
    try {
      let companyId = createdCompanyId;

      if (!companyId) {
        const { data: transactionResult, error: transactionError } = await supabase.rpc('checkout_transaction' as any, {
          p_company_name: billingInfo.companyName,
          p_address: billingInfo.address,
          p_city: billingInfo.city,
          p_nuit: billingInfo.nuit,
          p_phone: billingInfo.phone,
          p_country: billingInfo.country,
          p_province: billingInfo.province,
          p_plan_id: selectedPlan.id,
          p_amount: selectedPlan.price,
          p_payment_method: paymentMethod
        });

        if (transactionError) throw transactionError;
        companyId = transactionResult.company_id;
        setCreatedCompanyId(companyId);
      } else {
        await supabase.from('companies').update({
          name: billingInfo.companyName,
          address: billingInfo.address,
          city: billingInfo.city,
          cnpj: billingInfo.nuit,
          phone: billingInfo.phone,
          country: billingInfo.country,
          province: billingInfo.province
        }).eq('id', companyId);
      }

      // Calculate final amount after coupon discount
      const baseAmount = getPrice(selectedPlan);
      const finalAmount = calculateTotal(baseAmount);
      const finalMznAmount = convertToMZN(finalAmount, currency);
      const isFreeCheckout = finalAmount <= 0;

      // Call Debito API via Edge Function ONLY if final amount > 0 (after coupon discount)
      let paymentResult: any = { status: 200, message: 'Free plan activated', success: true, checkout_url: null };

      if (!isFreeCheckout) {
        const amount = finalAmount;
        const mznAmount = finalMznAmount;

        const { data: payResult, error: functionError } = await supabase.functions.invoke('create-payment', {
          body: {
            amount: amount,
            mzn_amount: mznAmount,
            currency: currency,
            paymentMethod: paymentMethod,
            phoneNumber: billingInfo.phone,
            companyId: companyId,
            planId: selectedPlan.id,
            couponCode: appliedCoupon ? appliedCoupon.code : null
          }
        });

        if (functionError) throw new Error(functionError.message);
        paymentResult = payResult;
      } else {
        // For free plan (100% coupon), we need to assign the selected plan to the company
        // First, expire any existing active plans
        await supabase
          .from('company_plans')
          .update({ status: 'expired', expires_at: new Date().toISOString() })
          .eq('company_id', companyId)
          .eq('status', 'active');

        // Calculate expiration date (30 days from now)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);

        // Try to update existing 'pending' plan first
        const { data: updatedPlans, error: updateError } = await supabase
          .from('company_plans')
          .update({
            status: 'active',
            started_at: new Date().toISOString(),
            expires_at: expiresAt.toISOString()
          })
          .eq('company_id', companyId)
          .eq('plan_id', selectedPlan.id)
          .eq('status', 'pending')
          .select();

        if (updateError || !updatedPlans || updatedPlans.length === 0) {
          // If no pending plan found, insert new active plan entry
          const { error: planError } = await supabase.from('company_plans').insert({
            company_id: companyId,
            plan_id: selectedPlan.id,
            status: 'active',
            started_at: new Date().toISOString(),
            expires_at: expiresAt.toISOString()
          });

          if (planError) console.error("Error activating free plan", planError);
        }
      }

      // Check for Debito API success status
      const isSuccessfulResult =
        paymentResult?.status === 200 ||
        paymentResult?.status === 'success' ||
        paymentResult?.success === true ||
        paymentResult?.message?.toLowerCase().includes('successfully') ||
        paymentResult?.message?.toLowerCase().includes('sucesso') ||
        paymentResult?.message?.toLowerCase().includes('concluída') ||
        paymentResult?.message?.toLowerCase().includes('processado') ||
        !!paymentResult?.checkout_url;

      // For free checkout we don't require payment gateway signals.
      if (!isFreeCheckout && !isSuccessfulResult && paymentMethod !== 'card') {
        throw new Error(paymentResult?.message || t('checkout.error'));
      }

      // If total is 0, never go through card redirect flow.
      if (!isFreeCheckout && paymentMethod === 'card') {
        if (paymentResult?.checkout_url) {
          window.location.href = paymentResult.checkout_url;
          return; // Redirecting, no need to set isSuccessGlobal
        } else {
          // If Card selected but NO URL, it's a FAILURE.
          throw new Error('Falha ao iniciar pagamento com cartão: Link não gerado.');
        }
      } else {
        // For non-card methods, proceed to activate logic below
        // (already validated isSuccessfulResult check above for non-card)
      }
      // Task 23: Automatic WhatsApp Instance Creation
      try {
        if (selectedPlan.has_whatsapp) {
          const sanitizedName = billingInfo.companyName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');

          const instanceName = `${sanitizedName}-${Math.random().toString(36).substring(2, 6)}`;

          console.log('Creating automatic WhatsApp instance:', instanceName);

          await supabase.functions.invoke('whatsapp', {
            body: {
              action: 'create-instance',
              instance_name: instanceName,
              company_id: companyId
            }
          });

          // The 'whatsapp' Edge Function already upserts the instance into the database
          // with 'qr_ready' status, so we don't need a manual insert here which causes 409 Conflict.
        }
      } catch (waError) {
        console.error('Error creating automatic WhatsApp instance:', waError);
      }

      // Send welcome email
      try {
        console.log('Sending welcome email to:', user.email);
        await supabase.functions.invoke('send-welcome-email', {
          body: {
            companyId: companyId,
            planId: selectedPlan.id,
            userEmail: user.email
          }
        });
      } catch (emailError) {
        console.error('Error sending welcome email:', emailError);
        // Don't block checkout if email fails
      }

      isSuccessGlobal = true;
      setCheckoutStatus('success');
      setSuccessDialog(true);
      startCountdown();


    } catch (error: any) {
      console.error('Checkout error:', error);
      setCheckoutStatus('error');
      toast({
        title: t('common.error'),
        description: error.message || t('checkout.error'),
        variant: 'destructive'
      });
    } finally {
      if (!isSuccessGlobal) {
        setSubmitting(false);
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/', { replace: true });
      toast({
        title: t('common.success'),
        description: 'Sessão encerrada com sucesso.'
      });
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const startCountdown = () => {
    let count = 3;
    const interval = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(interval);
        navigate('/dashboard');
      }
    }, 1000);
  };

  const getPlanName = (plan: Plan | null) => {
    if (!plan) return '';
    return i18n.language === 'en' && plan.name_en ? plan.name_en : plan.name;
  };

  const getPlanDescription = (plan: Plan | null) => {
    if (!plan) return '';
    return i18n.language === 'en' && plan.description_en ? plan.description_en : plan.description;
  };

  const getPlanFeatures = (plan: Plan | null) => {
    if (!plan) return [];
    return [
      `${plan.visitors_limit === -1 ? t('checkout.unlimited') : plan.visitors_limit} ${t('checkout.visitorsPerMonth')}`,
      `${plan.users_limit === -1 ? t('checkout.unlimited') : plan.users_limit} ${t('checkout.users')}`,
      `${plan.departments_limit === -1 ? t('checkout.unlimited') : plan.departments_limit} ${t('checkout.departments')}`,
      plan.has_whatsapp ? t('navigation.whatsapp') : null,
      plan.has_reports ? t('dashboard.reports') : null,
      plan.has_email_campaigns ? t('navigation.campaigns') : null,
      plan.has_api ? t('checkout.apiAccess', { defaultValue: 'Acesso API' }) : null,
    ].filter(Boolean);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border sticky top-0 bg-background/80 backdrop-blur-sm z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2">
            <img src={portacontrolLogo} alt="PortaControl Logo" className="h-14 w-auto" />
          </Link>

          <div className="flex items-center gap-4">
            <CurrencySelector />
            {user && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="text-muted-foreground hover:text-primary transition-colors"
              >
                <LogOut className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Sair / Terminar sessão</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="border-b border-border py-4">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-center gap-4">
            {[
              { num: 1, label: t('checkout.selectPlan') },
              { num: 2, label: t('settings.general') },
              { num: 3, label: t('settings.amount') }
            ].map((s, i) => (
              <div key={s.num} className="flex items-center">
                <div className={cn(
                  "flex items-center gap-2",
                  step >= s.num ? "text-primary" : "text-muted-foreground"
                )}>
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
                    step >= s.num ? "bg-primary text-white" : "bg-muted"
                  )}>
                    {step > s.num ? <Check className="h-4 w-4" /> : s.num}
                  </div>
                  <span className="hidden sm:inline text-sm font-medium">{s.label}</span>
                </div>
                {i < 2 && <ChevronRight className="h-4 w-4 mx-4 text-muted-foreground" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {step === 1 && (
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-2">{t('checkout.selectPlan')}</h1>
              <p className="text-muted-foreground">{t('checkout.selectPlanDescription')}</p>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {plans.map((plan) => (
                <Card
                  key={plan.id}
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary/50",
                    selectedPlan?.id === plan.id && "ring-2 ring-primary border-primary"
                  )}
                  onClick={() => setSelectedPlan(plan)}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      {getPlanName(plan)}
                      {plan.name === 'Profissional' && (
                        <span className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded-full">
                          {t('settings.popular')}
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription>{getPlanDescription(plan)}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4">
                      <span className="text-3xl font-bold">{formatPrice(plan)}</span>
                      {plan.price > 0 && <span className="text-muted-foreground">{t('settings.perMonth')}</span>}
                    </div>
                    <ul className="space-y-2">
                      {getPlanFeatures(plan).map((feature, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="flex justify-center mt-8">
              <Button size="lg" onClick={() => setStep(2)} disabled={!selectedPlan}>
                {t('common.continue')}
                <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="max-w-xl mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-2">{t('settings.general')}</h1>
              <p className="text-muted-foreground">{t('settings.companyInfoDescription')}</p>
            </div>
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label>{t('settings.companyName')} *</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-10"
                        value={billingInfo.companyName}
                        onChange={(e) => setBillingInfo({ ...billingInfo, companyName: e.target.value })}
                        placeholder="Nome da Empresa"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('settings.country', { defaultValue: 'País' })}</Label>
                      <Select
                        value={billingInfo.country}
                        onValueChange={(val) => setBillingInfo({ ...billingInfo, country: val, province: '' })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione o país" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(countryProvinces).map(c => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{t('settings.province', { defaultValue: 'Província' })}</Label>
                      <Select
                        value={billingInfo.province}
                        onValueChange={(val) => setBillingInfo({ ...billingInfo, province: val })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione a província" />
                        </SelectTrigger>
                        <SelectContent>
                          {billingInfo.country && countryProvinces[billingInfo.country]?.map((p: string) => (
                            <SelectItem key={p} value={p}>{p}</SelectItem>
                          )) || <SelectItem value="none" disabled>Selecione um país primeiro</SelectItem>}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('settings.city')}</Label>
                      <Input
                        value={billingInfo.city}
                        onChange={(e) => setBillingInfo({ ...billingInfo, city: e.target.value })}
                        placeholder="Cidade"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('settings.nuit')}</Label>
                      <Input
                        value={billingInfo.nuit}
                        onChange={(e) => setBillingInfo({ ...billingInfo, nuit: e.target.value })}
                        placeholder="NUIT / CNPJ"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('settings.address')}</Label>
                      <Textarea
                        value={billingInfo.address}
                        onChange={(e) => setBillingInfo({ ...billingInfo, address: e.target.value })}
                        placeholder="Endereço"
                        className="min-h-[80px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('settings.phone')}</Label>
                      <Input
                        value={billingInfo.phone}
                        onChange={(e) => setBillingInfo({ ...billingInfo, phone: e.target.value })}
                        placeholder="Telefone"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-between mt-8">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ChevronLeft className="mr-2 h-4 w-4" />
                {t('common.back')}
              </Button>
              <Button onClick={() => setStep(3)} disabled={!billingInfo.companyName.trim()}>
                {t('common.continue')}
                <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="max-w-xl mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-2">{t('checkout.paymentMethod')}</h1>
              <p className="text-muted-foreground">{t('checkout.paymentMethodDescription')}</p>
            </div>
            {/* Coupon Section */}
            <Card className="mb-6">
              <CardHeader><CardTitle className="text-lg">{t('checkout.orderSummary')}</CardTitle></CardHeader>
              <CardContent>
                <div className="flex justify-between items-center pb-4 border-b">
                  <div>
                    <p className="font-medium">{getPlanName(selectedPlan)}</p>
                    <p className="text-sm text-muted-foreground">{t('checkout.monthlyBilling')}</p>
                  </div>
                  <p className="font-bold text-lg">{formatPrice(selectedPlan)}</p>
                </div>

                {/* Coupon Input */}
                <div className="py-4 border-b">
                  <Label htmlFor="coupon" className="mb-2 block">Cupom de Desconto</Label>
                  <div className="flex gap-2">
                    <Input
                      id="coupon"
                      placeholder="Código do cupom"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      disabled={!!appliedCoupon}
                    />
                    {!appliedCoupon ? (
                      <Button
                        variant="outline"
                        onClick={handleApplyCoupon}
                        disabled={!couponCode || couponLoading}
                      >
                        {couponLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Aplicar
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponCode('');
                        }}
                      >
                        Remover
                      </Button>
                    )}
                  </div>
                  {couponError && <p className="text-sm text-destructive mt-1">{couponError}</p>}
                  {appliedCoupon && (
                    <p className="text-sm text-green-600 mt-1 flex items-center">
                      <Check className="h-3 w-3 mr-1" />
                      Cupom aplicado: {appliedCoupon.code}
                      ({appliedCoupon.discount_type === 'percentage' ? `${appliedCoupon.discount_value}%` : `${appliedCoupon.discount_value} MZN`} OFF)
                    </p>
                  )}
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between items-center py-2 text-green-600">
                    <p className="font-medium">Desconto</p>
                    <p className="font-bold">
                      - {appliedCoupon.discount_type === 'percentage'
                        ? `${appliedCoupon.discount_value}%`
                        : formatPrice({ price: appliedCoupon.discount_value, currency: 'MZN' } as any)}
                    </p>
                  </div>
                )}

                <div className="flex justify-between items-center pt-4">
                  <p className="font-semibold">Total</p>
                  <p className="font-bold text-xl text-primary">
                    {formatPrice({ ...selectedPlan, price: calculateTotal(selectedPlan.price) } as any)}
                  </p>
                </div>
              </CardContent>
            </Card>

            {selectedPlan && calculateTotal(selectedPlan.price || 0) > 0 ? (
              <Card className="mb-6">
                <CardContent className="pt-6">
                  <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
                    {(!paymentConfig || paymentConfig.methods?.card) && (
                      <div className={cn("flex items-center gap-4 p-4 border rounded-lg cursor-pointer", paymentMethod === 'card' && "border-primary bg-primary/5")}>
                        <RadioGroupItem value="card" id="card" />
                        <Label htmlFor="card" className="flex items-center gap-3 cursor-pointer flex-1">
                          <CreditCard className="h-5 w-5" />
                          <div><p className="font-medium">{t('checkout.card')}</p><p className="text-sm text-muted-foreground">Visa, Mastercard</p></div>
                        </Label>
                      </div>
                    )}
                    {currency === 'MZN' && (!paymentConfig || paymentConfig.methods?.mpesa) && (
                      <div className={cn("flex items-center gap-4 p-4 border rounded-lg cursor-pointer mt-3", paymentMethod === 'mpesa' && "border-primary bg-primary/5")}>
                        <RadioGroupItem value="mpesa" id="mpesa" />
                        <Label htmlFor="mpesa" className="flex items-center gap-3 cursor-pointer flex-1">
                          <Smartphone className="h-5 w-5 text-red-600" />
                          <div><p className="font-medium">{t('checkout.mpesa')}</p><p className="text-sm text-muted-foreground">M-Pesa</p></div>
                        </Label>
                      </div>
                    )}
                  </RadioGroup>
                </CardContent>
              </Card>
            ) : (
              <Card className="mb-6 bg-primary/5 border-primary">
                <CardContent className="pt-6 text-center">
                  <Shield className="h-12 w-12 text-primary mx-auto mb-4" />
                  <p className="font-medium text-lg">{t('checkout.freePlanActivation', { defaultValue: 'Ativação do Plano Gratuito' })}</p>
                  <p className="text-muted-foreground">{t('checkout.noPaymentRequired', { defaultValue: 'Nenhum pagamento necessário.' })}</p>
                </CardContent>
              </Card>
            )}

            {selectedPlan && calculateTotal(selectedPlan.price || 0) > 0 && (paymentMethod === 'mpesa' || paymentMethod === 'emola') && (
              <div className="mt-4 p-4 bg-muted/50 rounded-lg border">
                <Label>{t('checkout.phoneNumber')}</Label>
                <Input
                  placeholder="84/85 xxxxxxx"
                  value={billingInfo.phone}
                  onChange={(e) => setBillingInfo({ ...billingInfo, phone: e.target.value })}
                  className="mt-2"
                />
              </div>
            )}

            <div className="flex justify-between mt-6">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ChevronLeft className="mr-2 h-4 w-4" />
                {t('common.back')}
              </Button>
              <Button onClick={handleSubmit} disabled={submitting} size="lg">
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {selectedPlan?.price === 0 ? t('common.confirm', { defaultValue: 'Confirmar e Começar' }) : t('checkout.confirmAndPay')}
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={checkoutStatus === 'processing'} onOpenChange={() => { }}>
        <DialogContent className="sm:max-w-md text-center py-10">
          <div className="flex flex-col items-center gap-6">
            <div className="relative">
              <div className="h-20 w-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <Shield className="h-10 w-10 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <div>
              <DialogTitle className="text-xl mb-2">{t('checkout.processing')}</DialogTitle>
              <DialogDescription>{t('checkout.processingDetail')}</DialogDescription>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={successDialog} onOpenChange={setSuccessDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-bold flex flex-col items-center gap-2">
              <div className="h-16 w-16 bg-green-100 rounded-full flex items-center justify-center mb-2">
                <Check className="h-10 w-10 text-green-600" />
              </div>
              {t('checkout.success')}
            </DialogTitle>
            <DialogDescription className="space-y-4 pt-4 text-center">
              <p className="text-lg">{t('checkout.planActivated')} <strong>{getPlanName(selectedPlan)}</strong></p>
              <p className="text-sm text-muted-foreground">{t('checkout.redirectingIn')} <strong>{countdown} segundos...</strong></p>
            </DialogDescription>
          </DialogHeader>
          <Button onClick={() => navigate('/dashboard')} className="w-full">{t('checkout.goToDashboard')}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
