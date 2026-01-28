import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { 
  Shield, 
  Building2, 
  Users, 
  UserCheck, 
  MessageSquare, 
  BarChart3,
  ChevronRight,
  ChevronLeft,
  Check,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OnboardingWizardProps {
  open: boolean;
  onComplete: () => void;
}

const steps = [
  {
    title: 'Bem-vindo ao PortaControl!',
    description: 'O sistema mais completo para gestão de visitantes em Moçambique.',
    icon: Shield,
    content: (
      <div className="text-center space-y-4">
        <div className="w-20 h-20 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
          <Sparkles className="h-10 w-10 text-primary" />
        </div>
        <p className="text-muted-foreground">
          Vamos guiá-lo pelos primeiros passos para configurar a sua empresa e começar a gerir visitantes de forma eficiente.
        </p>
      </div>
    )
  },
  {
    title: 'Configure a sua Empresa',
    description: 'Acesse Configurações para adicionar logo e informações da empresa.',
    icon: Building2,
    content: (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-muted/50 border border-border">
          <div className="flex items-start gap-3">
            <Building2 className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="font-medium">Configurações → Geral</p>
              <p className="text-sm text-muted-foreground">
                Adicione o nome, logótipo, endereço e contactos da sua empresa.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    title: 'Crie Departamentos',
    description: 'Organize os visitantes por departamento.',
    icon: Users,
    content: (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-muted/50 border border-border">
          <div className="flex items-start gap-3">
            <Users className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="font-medium">Menu → Departamentos</p>
              <p className="text-sm text-muted-foreground">
                Crie departamentos como Recursos Humanos, TI, Financeiro, etc.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    title: 'Adicione Gestores',
    description: 'Gestores recebem notificações de novos visitantes.',
    icon: UserCheck,
    content: (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-muted/50 border border-border">
          <div className="flex items-start gap-3">
            <UserCheck className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="font-medium">Departamentos → Adicionar Gestor</p>
              <p className="text-sm text-muted-foreground">
                Associe gestores aos departamentos para receberem alertas de visita.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    title: 'Configure WhatsApp',
    description: 'Envie notificações automáticas via WhatsApp.',
    icon: MessageSquare,
    content: (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-muted/50 border border-border">
          <div className="flex items-start gap-3">
            <MessageSquare className="h-5 w-5 text-green-500 mt-0.5" />
            <div>
              <p className="font-medium">Menu → WhatsApp</p>
              <p className="text-sm text-muted-foreground">
                Conecte o seu WhatsApp Business para enviar mensagens automáticas.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    title: 'Pronto para Começar!',
    description: 'A sua empresa está configurada.',
    icon: BarChart3,
    content: (
      <div className="text-center space-y-4">
        <div className="w-20 h-20 mx-auto rounded-2xl bg-green-100 flex items-center justify-center">
          <Check className="h-10 w-10 text-green-600" />
        </div>
        <p className="text-muted-foreground">
          Agora pode começar a registar visitantes e acompanhar tudo pelo dashboard.
        </p>
      </div>
    )
  }
];

export function OnboardingWizard({ open, onComplete }: OnboardingWizardProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);

  const handleComplete = async () => {
    if (user) {
      await supabase
        .from('profiles')
        .update({ has_completed_onboarding: true })
        .eq('id', user.id);
    }
    onComplete();
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const step = steps[currentStep];
  const StepIcon = step.icon;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-lg" hideClose>
        {/* Progress */}
        <div className="flex gap-1 mb-6">
          {steps.map((_, i) => (
            <div 
              key={i}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                i <= currentStep ? "bg-primary" : "bg-muted"
              )}
            />
          ))}
        </div>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded-xl bg-primary/10 flex items-center justify-center mb-4">
            <StepIcon className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold">{step.title}</h2>
          <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
        </div>

        {/* Content */}
        <div className="min-h-[120px]">
          {step.content}
        </div>

        {/* Navigation */}
        <div className="flex justify-between mt-6">
          <Button 
            variant="ghost" 
            onClick={handlePrev}
            disabled={currentStep === 0}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Anterior
          </Button>
          <div className="text-sm text-muted-foreground">
            {currentStep + 1} / {steps.length}
          </div>
          <Button onClick={handleNext}>
            {currentStep === steps.length - 1 ? (
              <>
                Começar
                <Check className="ml-2 h-4 w-4" />
              </>
            ) : (
              <>
                Próximo
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
