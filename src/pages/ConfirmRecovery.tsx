import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import portacontrolLogo from '@/assets/portacontrol-logo.png';

export default function ConfirmRecovery() {
    const [searchParams] = useSearchParams();
    const link = searchParams.get('link');

    const handleConfirm = () => {
        if (link) {
            window.location.href = decodeURIComponent(link);
        }
    };

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <div className="flex items-center justify-center gap-2 mb-8">
                    <img src={portacontrolLogo} alt="PortaControl" className="h-20 w-auto" />
                </div>

                <Card className="border-border/50 text-center">
                    <CardHeader>
                        <div className="bg-primary/10 text-primary rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
                            <ShieldCheck className="h-6 w-6" />
                        </div>
                        <CardTitle className="text-2xl">Confirmar Redefinição</CardTitle>
                        <CardDescription>
                            Para garantir a segurança da sua conta, clique no botão abaixo para prosseguir com a redefinição da sua senha.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Button
                            className="w-full h-12 text-lg gap-2"
                            onClick={handleConfirm}
                            disabled={!link}
                        >
                            Confirmar e Continuar
                            <ArrowRight className="h-5 w-5" />
                        </Button>
                        <p className="text-xs text-muted-foreground">
                            Este passo adicional impede que scanners de e-mail desativem o seu link de segurança.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
