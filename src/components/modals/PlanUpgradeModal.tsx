import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { Zap, Check, ArrowRight, Building2 } from 'lucide-react';
import { useCurrency } from '@/hooks/useCurrency';
import { useNavigate } from 'react-router-dom';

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
  visitors_limit: number | null;
  departments_limit: number | null;
  users_limit: number | null;
  has_reports: boolean;
  has_whatsapp: boolean;
  has_email_campaigns: boolean;
  has_api: boolean;
}

interface PlanUpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preSelectedPlan?: Plan | null;
}

export function PlanUpgradeModal({ open, onOpenChange, preSelectedPlan }: PlanUpgradeModalProps) {
  const { t, i18n } = useTranslation();
  const { formatPrice, currency } = useCurrency();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { plan: currentPlan, companyId } = usePlanLimits();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      fetchPlans();
      if (preSelectedPlan) {
        setSelectedPlanId(preSelectedPlan.id);
      }
    }
  }, [open, preSelectedPlan]);

  const fetchPlans = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('plans')
      .select('*')
      .eq('is_active', true)
      .gt('price', 0)
      .order('price');

    if (data) setPlans(data);
    setLoading(false);
  };

  const formatLimit = (limit: number | null) => {
    if (limit === null || limit === -1) return t('checkout.unlimited', { defaultValue: 'Ilimitado' });
    return limit.toString();
  };

  const getPlanName = (plan: Plan) => {
    if (!plan) return '';
    return i18n.language === 'en' && plan.name_en ? plan.name_en : plan.name;
  };

  const handleSubmit = async () => {
    if (!selectedPlanId || !companyId) {
      toast({ title: t('settings.selectPlan', { defaultValue: 'Selecione um plano' }), variant: 'destructive' });
      return;
    }

    // Redirect to centralized checkout
    onOpenChange(false);
    navigate(`/checkout?plan=${selectedPlanId}`);
  };

  const selectedPlan = plans.find(p => p.id === selectedPlanId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
              <Zap className="h-7 w-7 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl">
                {t('settings.chooseNewPlan', { defaultValue: 'Escolha seu novo plano' })}
              </DialogTitle>
              <DialogDescription className="text-sm mt-1">
                {`${t('settings.currentPlan', { defaultValue: 'Plano atual' })}: ${currentPlan?.name || t('settings.free', { defaultValue: 'Grátis' })}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-4">
            <div className="relative">
              <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            </div>
            <p className="text-sm text-muted-foreground">{t('settings.loadingPlans', { defaultValue: 'A carregar planos...' })}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <RadioGroup value={selectedPlanId || ''} onValueChange={setSelectedPlanId}>
              {plans.map((plan) => {
                const isCurrentPlan = currentPlan?.id === plan.id;
                return (
                  <div key={plan.id} className="relative">
                    <RadioGroupItem value={plan.id} id={plan.id} className="peer sr-only" disabled={isCurrentPlan} />
                    <Label
                      htmlFor={plan.id}
                      className={`flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all
                        ${isCurrentPlan ? 'opacity-50 cursor-not-allowed border-muted' : 'hover:border-primary/50'}
                        peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5
                      `}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <span className="font-semibold text-lg">{getPlanName(plan)}</span>
                            {isCurrentPlan && <Badge variant="secondary" className="ml-2">{t('settings.current', { defaultValue: 'Atual' })}</Badge>}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-2xl font-bold">{formatPrice(plan)}</span>
                          <span className="text-sm text-muted-foreground">{t('settings.perMonth')}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Check className="h-3 w-3 text-primary" />
                          <span>{formatLimit(plan.visitors_limit)} {t('navigation.visitors', { defaultValue: 'visitantes' })}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Check className="h-3 w-3 text-primary" />
                          <span>{formatLimit(plan.departments_limit)} {t('settings.departments', { defaultValue: 'deptos' })}</span>
                        </div>
                        {plan.has_whatsapp && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Check className="h-3 w-3 text-primary" />
                            <span>WhatsApp</span>
                          </div>
                        )}
                        {plan.has_reports && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Check className="h-3 w-3 text-primary" />
                            <span>{t('dashboard.reports')}</span>
                          </div>
                        )}
                      </div>
                    </Label>
                  </div>
                );
              })}
            </RadioGroup>

            {selectedPlan && (
              <div className="bg-muted/50 rounded-xl p-4 mt-4">
                <p className="text-sm text-muted-foreground mb-1">{t('checkout.orderSummary', { defaultValue: 'Resumo do pedido' })}</p>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{getPlanName(selectedPlan)}</span>
                  <span className="text-xl font-bold">{formatPrice(selectedPlan)}{t('settings.perMonth')}</span>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button
                className="flex-1"
                onClick={handleSubmit}
                disabled={!selectedPlanId}
              >
                {t('billing.upgrade', { defaultValue: 'Fazer Upgrade Agora' })}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                {t('common.cancel', { defaultValue: 'Cancelar' })}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}