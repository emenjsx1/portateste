import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Lock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlanLimits } from '@/hooks/usePlanLimits';

export function PlanStatusBanner() {
  const navigate = useNavigate();
  const { isBlocked, planStatus, plan, needsUpgrade, isApproachingLimit, loading } = usePlanLimits();

  if (loading) return null;

  if (isBlocked) {
    return (
      <Alert className="bg-destructive/10 border-destructive mb-4">
        <Lock className="h-4 w-4 text-destructive" />
        <AlertDescription className="flex items-center justify-between">
          <span className="text-destructive font-medium">
            {planStatus.status === 'expired'
              ? 'Seu plano expirou. Renove para continuar a usar o sistema.'
              : 'Pagamento pendente. Atualize seu plano para desbloquear o acesso.'}
          </span>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => navigate('/dashboard/billing')}
          >
            Renovar Agora
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (needsUpgrade) {
    return (
      <Alert className="bg-destructive/10 border-destructive mb-4">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <AlertDescription className="flex items-center justify-between">
          <span className="text-destructive font-medium">
            Você atingiu o limite do seu plano {plan?.name}. Atualize para continuar a usar todos os recursos.
          </span>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => navigate('/dashboard/billing')}
          >
            Fazer Upgrade
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (isApproachingLimit) {
    return (
      <Alert className="bg-warning/10 border-warning mb-4">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <AlertDescription className="flex items-center justify-between">
          <span className="text-warning font-medium">
            Você está próximo do limite do seu plano {plan?.name}. Considere atualizar para evitar interrupções.
          </span>
          <Button
            size="sm"
            variant="outline"
            className="border-warning text-warning hover:bg-warning hover:text-warning-foreground"
            onClick={() => navigate('/dashboard/billing')}
          >
            Ver Planos
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}
