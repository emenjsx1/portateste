import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Shield, ArrowLeft, Loader2 } from 'lucide-react';
import { z } from 'zod';
import portacontrolLogo from '@/assets/portacontrol-logo.png';

const emailSchema = z.object({
    email: z.string().email('Email inválido'),
});

export default function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState('');
    const { toast } = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        const result = emailSchema.safeParse({ email });
        if (!result.success) {
            setError(result.error.errors[0].message);
            setIsLoading(false);
            return;
        }

        try {
            const { data, error } = await supabase.functions.invoke('request-password-reset', {
                body: { email }
            });

            if (error) throw error;
            if (data?.error) throw new Error(data.error);

            setIsSuccess(true);
            toast({
                title: 'Email enviado',
                description: 'Verifique a sua caixa de correio para redefinir a senha.',
            });
        } catch (err: any) {
            console.error('Password reset error:', err);
            setError(err.message || 'Ocorreu um erro ao enviar o email.');
            toast({
                title: 'Erro',
                description: err.message || 'Ocorreu um erro ao enviar o email.',
                variant: 'destructive',
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <Link to="/" className="flex items-center justify-center gap-2 mb-8">
                    <img src={portacontrolLogo} alt="PortaControl" className="h-20 w-auto" />
                </Link>

                <Card className="border-border/50">
                    <CardHeader className="text-center">
                        <CardTitle className="text-2xl">Recuperar Senha</CardTitle>
                        <CardDescription>
                            Introduza o seu email para receber um link de redefinição
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isSuccess ? (
                            <div className="text-center space-y-4">
                                <div className="bg-primary/10 text-primary rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
                                    <Shield className="h-6 w-6" />
                                </div>
                                <p className="text-muted-foreground">
                                    Enviámos um email com instruções para redefinir a sua senha.
                                    Por favor verifique a sua caixa de entrada e spam.
                                </p>
                                <Button variant="outline" className="w-full" onClick={() => setIsSuccess(false)}>
                                    Tentar outro email
                                </Button>
                                <Link to="/auth">
                                    <Button variant="link" className="w-full mt-2">
                                        Voltar ao Login
                                    </Button>
                                </Link>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="seu@email.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className={error ? 'border-destructive' : ''}
                                    />
                                    {error && <p className="text-xs text-destructive">{error}</p>}
                                </div>

                                <Button type="submit" className="w-full" disabled={isLoading}>
                                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Enviar Link
                                </Button>

                                <div className="mt-4 text-center">
                                    <Link to="/auth" className="flex items-center justify-center text-sm text-muted-foreground hover:text-foreground">
                                        <ArrowLeft className="mr-2 h-4 w-4" />
                                        Voltar ao Login
                                    </Link>
                                </div>
                            </form>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
