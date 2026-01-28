import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Lock, Zap, Check, ArrowRight, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

interface UpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type?: 'limit' | 'blocked' | 'feature';
  reason?: 'limit' | 'blocked' | 'feature' | 'upgrade';
  feature?: string;
  currentPlan?: string;
  currentUsage?: number;
  limit?: number;
  limitInfo?: { allowed: boolean; current: number; limit: number };
  resourceType?: string;
}

interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  visitors_limit: number | null;
  departments_limit: number | null;
  users_limit: number | null;
  has_reports: boolean;
  has_whatsapp: boolean;
  has_email_campaigns: boolean;
  has_api: boolean;
  description?: string;
}

export function UpgradeModal({
  open,
  onOpenChange,
  type,
  reason,
  feature,
  currentPlan = 'Grátis',
  currentUsage = 0,
  limit = 0,
  limitInfo,
  resourceType
}: UpgradeModalProps) {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  // Support both 'type' and 'reason' prop for backwards compatibility
  const modalType = type || reason || 'upgrade';

  useEffect(() => {
    if (open) {
      fetchPlans();
    }
  }, [open]);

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

  const handleUpgrade = () => {
    onOpenChange(false);
    navigate('/dashboard/settings?tab=plans');
  };

  const actualUsage = limitInfo?.current ?? currentUsage;
  const actualLimit = limitInfo?.limit ?? limit;
  const actualFeature = resourceType || feature;

  const getIcon = () => {
    switch (modalType) {
      case 'blocked':
        return <Lock className="h-8 w-8 text-destructive" />;
      case 'limit':
        return <AlertTriangle className="h-8 w-8 text-warning" />;
      case 'feature':
        return <Zap className="h-8 w-8 text-primary" />;
      default:
        return <Zap className="h-8 w-8 text-primary" />;
    }
  };

  const getTitle = () => {
    switch (modalType) {
      case 'blocked':
        return 'Conta Bloqueada';
      case 'limit':
        return 'Limite Atingido';
      case 'feature':
        return 'Funcionalidade Premium';
      default:
        return 'Atualizar Plano';
    }
  };

  const getDescription = () => {
    switch (modalType) {
      case 'blocked':
        return 'Seu plano expirou ou está pendente de pagamento. Atualize para continuar a usar todas as funcionalidades.';
      case 'limit':
        return `Você atingiu o limite de ${actualLimit} ${actualFeature || 'itens'} do seu plano ${currentPlan}. Atualize para adicionar mais.`;
      case 'feature':
        return `A funcionalidade "${actualFeature}" não está disponível no plano ${currentPlan}. Atualize para desbloquear.`;
      default:
        return 'Escolha um plano que melhor atende às suas necessidades.';
    }
  };

  const getPlanFeatures = (plan: Plan) => {
    const features = [];

    // Limits
    if (plan.visitors_limit === -1 || !plan.visitors_limit) {
      features.push('Visitantes ilimitados');
    } else {
      features.push(`Até ${plan.visitors_limit} visitantes/mês`);
    }

    if (plan.departments_limit === -1 || !plan.departments_limit) {
      features.push('Departamentos ilimitados');
    } else {
      features.push(`${plan.departments_limit} departamento${plan.departments_limit !== 1 ? 's' : ''}`);
    }

    // Dynamic Features based on columns
    if (plan.has_reports) features.push('Relatórios avançados');
    else features.push('Relatórios básicos');

    if (plan.has_whatsapp || plan.price === 0) features.push('WhatsApp + Email');
    else features.push('Suporte por email');

    // Static features matching the image "base"
    features.push('Leitura QR');
    features.push('Kioske do Cliente');
    features.push('Link Único');

    if (plan.name === 'Enterprise') {
      features.push('Gestor de conta dedicado');
      features.push('SLA garantido');
      features.push('Suporte 24/7');
      features.push('Backup prioritário');
    } else if (plan.name === 'Profissional') {
      features.push('Campanhas de marketing');
      features.push('Suporte prioritário');
      features.push('Exportação PDF');
    }

    return features;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className={`h-14 w-14 rounded-xl flex items-center justify-center ${modalType === 'blocked' ? 'bg-destructive/10' :
              modalType === 'limit' ? 'bg-warning/10' : 'bg-primary/10'
              }`}>
              {getIcon()}
            </div>
            <div>
              <DialogTitle className="text-xl">{getTitle()}</DialogTitle>
              <DialogDescription className="text-sm mt-1">
                {getDescription()}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {modalType === 'limit' && (
          <div className="bg-muted/50 rounded-lg p-4 mb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">Uso atual</span>
              <span className="font-semibold">{actualUsage} / {actualLimit}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-warning rounded-full transition-all"
                style={{ width: '100%' }}
              />
            </div>
          </div>
        )}

        <div className="space-y-3">
          <p className="text-sm font-medium text-muted-foreground uppercase">Escolha um plano</p>
          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : plans.map((plan) => (
            <div
              key={plan.id}
              className={`border rounded-lg p-4 cursor-pointer transition-all hover:border-primary ${plan.name === 'Profissional' ? 'border-primary bg-primary/5' : 'border-border'
                }`}
              onClick={handleUpgrade}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{plan.name}</span>
                  {plan.name === 'Profissional' && (
                    <Badge className="bg-primary text-primary-foreground text-xs">Recomendado</Badge>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-lg font-bold">{plan.price.toLocaleString()}</span>
                  <span className="text-sm text-muted-foreground"> {plan.currency || 'MT'}/mês</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {getPlanFeatures(plan).map((f, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Check className="h-3 w-3 text-accent" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-4">
          <Button className="flex-1" onClick={handleUpgrade}>
            <Zap className="h-4 w-4 mr-2" />
            Ver Todos os Planos
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Agora não
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
