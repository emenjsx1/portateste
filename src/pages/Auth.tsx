import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import portacontrolLogo from '@/assets/portacontrol-logo.png';

export default function Auth() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const isSignUp = searchParams.get('mode') === 'signup';

  const loginSchema = z.object({
    email: z.string().email(t('auth.emailInvalid', { defaultValue: 'Email inválido' })),
    password: z.string().min(6, t('auth.passwordTooShort', { defaultValue: 'Senha deve ter pelo menos 6 caracteres' })),
  });

  const signupSchema = loginSchema.extend({
    fullName: z.string().min(2, t('auth.nameTooShort', { defaultValue: 'Nome deve ter pelo menos 2 caracteres' })),
    confirmPassword: z.string(),
  }).refine(data => data.password === data.confirmPassword, {
    message: t('auth.passwordsDontMatch', { defaultValue: 'Senhas não coincidem' }),
    path: ['confirmPassword'],
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { signIn, signInWithGoogle, signUp, signOut, user, isSuperAdmin, loading, roleLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!loading && !roleLoading && user) {
      // Check if user has a company (completed onboarding)
      const checkCompany = async () => {
        const { data: profile } = await supabase
          .from('profiles')
          .select('company_id, is_blocked')
          .eq('id', user.id)
          .maybeSingle() as any;

        if (profile?.is_blocked) {
          // Explicitly clear and direct to landing if blocked
          await signOut();
          toast({
            title: t('auth.accountBlocked', { defaultValue: 'Conta Bloqueada' }),
            description: t('auth.accountBlockedDetail', { defaultValue: 'A sua conta foi bloqueada pelo administrador. Contacte o suporte.' }),
            variant: "destructive"
          });
          navigate('/', { replace: true });
          return;
        }

        if (isSuperAdmin) {
          navigate('/super-admin', { replace: true });
        } else if (!profile?.company_id) {
          // New user without company - redirect to checkout
          navigate('/checkout', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      };
      checkCompany();
    }
  }, [user, isSuperAdmin, loading, roleLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setIsLoading(true);

    try {
      if (isSignUp) {
        const result = signupSchema.safeParse({ email, password, confirmPassword, fullName });
        if (!result.success) {
          const fieldErrors: Record<string, string> = {};
          result.error.errors.forEach(err => {
            if (err.path[0]) {
              fieldErrors[err.path[0] as string] = err.message;
            }
          });
          setErrors(fieldErrors);
          setIsLoading(false);
          return;
        }

        const { error } = await signUp(email, password, fullName);
        if (error) {
          if (error.message.includes('already registered')) {
            toast({ title: t('common.error'), description: t('auth.emailTaken', { defaultValue: 'Este email já está registado' }), variant: 'destructive' });
          } else {
            toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
          }
        } else {
          toast({ title: t('auth.accountCreated', { defaultValue: 'Conta criada' }), description: t('auth.welcome', { defaultValue: 'Bem-vindo ao PortaControl!' }) });
          
          // Send welcome email after account creation
          try {
            const welcomeEmailHtml = `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; line-height: 1.6; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .header { text-align: center; margin-bottom: 40px; background-color: #6d28d9; padding: 30px; border-radius: 8px; color: white; }
    .logo { max-width: 200px; }
    .logo-container { background-color: rgba(255,255,255,0.9); padding: 5px 10px; border-radius: 4px; display: inline-block; }
    .title { font-size: 28px; font-weight: bold; color: #1e293b; margin: 30px 0 20px; text-align: center; }
    .content { font-size: 16px; color: #475569; }
    .highlight { background-color: #f5f3ff; border-left: 4px solid #6d28d9; padding: 20px; margin: 30px 0; }
    .cta-button { display: inline-block; background-color: #6d28d9; color: #ffffff !important; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
    .footer { margin-top: 50px; padding: 30px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #ffffff; text-align: center; background-color: #000; border-radius: 0 0 8px 8px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header" style="background-color: #6d28d9;">
      <div class="logo-container">
        <img src="https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/portacontrol-logo.png" class="logo" alt="PortaControl" />
      </div>
      <div style="margin-top: 10px; font-weight: bold; font-size: 20px; letter-spacing: 1px;">PortaControl</div>
    </div>
    
    <h1 class="title">Bem-vindo ao PortaControl! 🎉</h1>
    
    <div class="content">
      <p>Olá ${fullName},</p>
      
      <p>É com grande prazer que damos as boas-vindas ao PortaControl!</p>
      
      <p>A sua conta foi criada com sucesso e já está pronta para usar.</p>
      
      <div class="highlight" style="border-left-color: #6d28d9; background-color: #f5f3ff;">
        <strong>Próximo Passo:</strong><br>
        Complete o seu registo escolhendo um plano e configurando a sua empresa.
      </div>
      
      <p><strong>O que fazer agora:</strong></p>
      <ol>
        <li>Escolha o plano que melhor se adapta às suas necessidades</li>
        <li>Configure os dados da sua empresa</li>
        <li>Configure os departamentos</li>
        <li>Adicione utilizadores à sua equipa</li>
        <li>Comece a registar visitantes e a gerir o acesso às suas instalações</li>
      </ol>
      
      <div style="text-align: center;">
        <a href="https://app.portacontrol.com/checkout" class="cta-button" style="background-color: #6d28d9;">Começar Agora</a>
      </div>
      
      <p>Se tiver alguma dúvida ou precisar de ajuda, não hesite em contactar a nossa equipa de suporte.</p>
      
      <p>Obrigado por escolher o PortaControl!</p>
      
      <p style="margin-top: 30px;">
        Cumprimentos,<br>
        <strong>Equipa PortaControl</strong>
      </p>
    </div>
    
    <div class="footer">
      <strong>PortaControl - Gestão de Acessos</strong><br>
      Maputo - Moçambique<br>
      Email: suporte@portacontrol.com
    </div>
  </div>
</body>
</html>
            `;
            
            await supabase.functions.invoke('send-email', {
              body: {
                to: email,
                subject: 'Bem-vindo ao PortaControl! 🎉',
                html: welcomeEmailHtml,
                skip_template: true
              }
            });
          } catch (emailError) {
            console.error('Error sending welcome email:', emailError);
            // Don't block signup if email fails
          }
          
          // Redirect will happen automatically via useEffect when user state updates
        }
      } else {
        const result = loginSchema.safeParse({ email, password });
        if (!result.success) {
          const fieldErrors: Record<string, string> = {};
          result.error.errors.forEach(err => {
            if (err.path[0]) {
              fieldErrors[err.path[0] as string] = err.message;
            }
          });
          setErrors(fieldErrors);
          setIsLoading(false);
          return;
        }

        const { error } = await signIn(email, password);
        if (error) {
          if (error.message.includes('Invalid login')) {
            toast({ title: t('common.error'), description: t('auth.invalidLogin', { defaultValue: 'Email ou senha incorretos' }), variant: 'destructive' });
          } else {
            toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
          }
        }
        // Redirect will happen automatically via useEffect when user state updates
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async () => {
    setIsLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        toast({
          title: t('common.error'),
          description: error.message,
          variant: 'destructive'
        });
      }
      // Redirect handled by useEffect
    } catch (error) {
      console.error('Social login error:', error);
      toast({
        title: t('common.error'),
        description: t('common.unexpectedError'),
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <img src={portacontrolLogo} alt="PortaControl" className="h-24 w-auto" />
        </Link>

        <Card className="border-border/50">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{isSignUp ? t('auth.signup') : t('auth.login')}</CardTitle>
            <CardDescription>
              {isSignUp
                ? t('auth.signupDescription', { defaultValue: 'Preencha os dados para criar a sua conta' })
                : t('auth.loginDescription', { defaultValue: 'Introduza as suas credenciais para aceder' })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignUp && (
                <div className="space-y-2">
                  <Label htmlFor="fullName">{t('auth.fullName')}</Label>
                  <Input
                    id="fullName"
                    type="text"
                    placeholder={t('auth.namePlaceholder', { defaultValue: 'O seu nome' })}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={errors.fullName ? 'border-destructive' : ''}
                  />
                  {errors.fullName && <p className="text-xs text-destructive">{errors.fullName}</p>}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={errors.email ? 'border-destructive' : ''}
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={errors.password ? 'border-destructive pr-10' : 'pr-10'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                {!isSignUp && (
                  <div className="flex justify-end">
                    <Link
                      to="/auth/forgot-password"
                      className="text-xs text-muted-foreground hover:text-primary hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </Link>
                  </div>
                )}
              </div>

              {isSignUp && (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">{t('auth.confirmPassword', { defaultValue: 'Confirmar Senha' })}</Label>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={errors.confirmPassword ? 'border-destructive' : ''}
                  />
                  {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSignUp ? t('auth.signup') : t('auth.login')}
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    {t('auth.or', { defaultValue: 'ou' })}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full gap-2 border-border/50 hover:bg-muted/50"
                onClick={handleSocialLogin}
                disabled={isLoading}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {t('auth.signInWithGoogle', { defaultValue: 'Entrar com Google' })}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm">
              {isSignUp ? (
                <p className="text-muted-foreground">
                  {t('auth.hasAccount')}{' '}
                  <Link to="/auth" className="text-primary hover:underline font-medium">
                    {t('auth.loginNow')}
                  </Link>
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {t('auth.noAccount')}{' '}
                  <Link to="/auth?mode=signup" className="text-primary hover:underline font-medium">
                    {t('auth.signupNow')}
                  </Link>
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
