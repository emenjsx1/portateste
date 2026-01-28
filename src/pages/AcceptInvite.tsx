import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Mail, Lock, User, Building2, Shield, Loader2 } from 'lucide-react';

export default function AcceptInvite() {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [invitation, setInvitation] = useState<any>(null);
    const [formData, setFormData] = useState({
        full_name: '',
        password: '',
        confirmPassword: ''
    });

    useEffect(() => {
        validateInvitation();
    }, [token]);

    const validateInvitation = async () => {
        if (!token) {
            toast({ title: 'Erro', description: 'Token de convite inválido', variant: 'destructive' });
            navigate('/');
            return;
        }

        try {
            // Use RPC to fetch invitation securely without RLS blocking
            const { data, error } = await supabase.rpc('get_invitation_by_token', {
                token_input: token
            });

            if (error) throw error;

            // RPC returns an array (or empty array), we expect a single item
            const invitationData = Array.isArray(data) ? data[0] : data;

            if (!invitationData) {
                throw new Error('Convite não encontrado, expirado ou já utilizado.');
            }

            // Map flat RPC response to nested structure expected by component
            setInvitation({
                ...invitationData,
                companies: { name: invitationData.company_name }
            });

        } catch (error: any) {
            console.error('Error validating invitation:', error);
            toast({ title: 'Erro', description: error.message || 'Erro ao validar convite', variant: 'destructive' });
            setTimeout(() => navigate('/'), 3000);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (formData.password !== formData.confirmPassword) {
            toast({ title: 'Erro', description: 'As senhas não coincidem', variant: 'destructive' });
            return;
        }

        if (formData.password.length < 6) {
            toast({ title: 'Erro', description: 'A senha deve ter pelo menos 6 caracteres', variant: 'destructive' });
            return;
        }

        setSubmitting(true);

        try {
            const { data, error } = await supabase.functions.invoke('accept-invitation', {
                body: {
                    token,
                    full_name: formData.full_name,
                    password: formData.password
                }
            });

            if (error) throw error;

            if (data.error) {
                throw new Error(data.error);
            }

            toast({
                title: 'Sucesso!',
                description: 'Conta criada com sucesso. Redirecionando para login...'
            });

            // Redirect to login after 2 seconds
            setTimeout(() => {
                navigate('/', { state: { email: invitation.email } });
            }, 2000);

        } catch (error: any) {
            console.error('Error accepting invitation:', error);
            toast({
                title: 'Erro',
                description: error.message || 'Falha ao criar conta',
                variant: 'destructive'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const roleNames: Record<string, string> = {
        admin: 'Administrador',
        manager: 'Gestor',
        user: 'Utilizador'
    };

    const rolePermissions: Record<string, string[]> = {
        admin: [
            '✅ Ver todos os módulos',
            '✅ Criar, editar e eliminar dados',
            '✅ Gerir configurações',
            '✅ Gerir utilizadores'
        ],
        manager: [
            '✅ Ver todos os módulos',
            '✅ Criar, editar e eliminar dados',
            '✅ Gerir configurações',
            '✅ Gerir utilizadores'
        ],
        user: [
            '✅ Ver todos os módulos',
            '✅ Criar e editar dados',
            '❌ Eliminar dados',
            '❌ Acesso às configurações'
        ]
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-muted-foreground">Validando convite...</p>
                </div>
            </div>
        );
    }

    if (!invitation) {
        return null;
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
            <Card className="w-full max-w-2xl border-border/50 shadow-xl">
                <CardHeader className="text-center space-y-4">
                    <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                        <Mail className="h-8 w-8 text-primary" />
                    </div>
                    <CardTitle className="text-3xl">Convite para PortaControl</CardTitle>
                    <CardDescription className="text-base">
                        Você foi convidado para se juntar à <strong>{invitation.companies?.name}</strong>
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Invitation Details */}
                    <div className="grid md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-3">
                            <Building2 className="h-5 w-5 text-primary" />
                            <div>
                                <p className="text-xs text-muted-foreground">Empresa</p>
                                <p className="font-medium">{invitation.companies?.name}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Shield className="h-5 w-5 text-primary" />
                            <div>
                                <p className="text-xs text-muted-foreground">Função</p>
                                <p className="font-medium">{roleNames[invitation.role]}</p>
                            </div>
                        </div>
                    </div>

                    {/* Permissions */}
                    <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                        <h3 className="font-semibold mb-3 flex items-center gap-2">
                            <Shield className="h-4 w-4" />
                            Suas Permissões
                        </h3>
                        <ul className="space-y-2 text-sm">
                            {rolePermissions[invitation.role]?.map((perm, i) => (
                                <li key={i} className="flex items-start gap-2">
                                    <span>{perm}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Registration Form */}
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="email"
                                    type="email"
                                    value={invitation.email}
                                    disabled
                                    className="pl-10 bg-muted"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="full_name">Nome Completo *</Label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="full_name"
                                    type="text"
                                    value={formData.full_name}
                                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                    placeholder="Seu nome completo"
                                    className="pl-10"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password">Senha *</Label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    placeholder="Mínimo 6 caracteres"
                                    className="pl-10"
                                    required
                                    minLength={6}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword">Confirmar Senha *</Label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="confirmPassword"
                                    type="password"
                                    value={formData.confirmPassword}
                                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                                    placeholder="Repita a senha"
                                    className="pl-10"
                                    required
                                    minLength={6}
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full bg-primary hover:bg-primary/90"
                            disabled={submitting}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Criando conta...
                                </>
                            ) : (
                                'Aceitar Convite e Criar Conta'
                            )}
                        </Button>
                    </form>

                    <p className="text-xs text-center text-muted-foreground">
                        Ao aceitar este convite, você concorda com os termos de uso do PortaControl
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}
