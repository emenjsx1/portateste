import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { MoveLeft, Home } from 'lucide-react';
import portacontrolLogo from '@/assets/portacontrol-logo.png';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 text-center">
      <Link to="/" className="mb-8">
        <img src={portacontrolLogo} alt="PortaControl" className="h-20 w-auto" />
      </Link>

      <div className="space-y-4 max-w-md mx-auto">
        <h1 className="text-9xl font-bold text-primary/20">404</h1>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('common.pageNotFound', { defaultValue: 'Página não encontrada' })}
        </h2>
        <p className="text-muted-foreground">
          {t('common.pageNotFoundDetail', { defaultValue: 'A página que procura não existe ou foi removida.' })}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
          <Button variant="outline" asChild>
            <Link to="/">
              <Home className="mr-2 h-4 w-4" />
              {t('common.home')}
            </Link>
          </Button>
          <Button asChild>
            <Link to="/dashboard">
              <MoveLeft className="mr-2 h-4 w-4" />
              {t('common.back')}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
