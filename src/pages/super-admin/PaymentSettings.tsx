
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, CreditCard, Smartphone, TestTube } from 'lucide-react';

interface DebitoConfig {
    api_key: string;
    wallets: {
        mpesa: string;
        emola: string;
        card: string;
    };
    methods: {
        mpesa: boolean;
        emola: boolean;
        card: boolean;
    };
}

const DEFAULT_CONFIG: DebitoConfig = {
    api_key: '',
    wallets: {
        mpesa: '',
        emola: '',
        card: ''
    },
    methods: {
        mpesa: true,
        emola: true,
        card: false
    }
};

export default function PaymentSettings() {
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [config, setConfig] = useState<DebitoConfig>(DEFAULT_CONFIG);

    // Test State
    const [testAmount, setTestAmount] = useState('10');
    const [testPhone, setTestPhone] = useState('');
    const [testMethod, setTestMethod] = useState<string>('mpesa');

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const { data, error } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'debito_config')
                .maybeSingle();

            if (error && error.code !== 'PGRST116') {
                throw error;
            }

            if (data?.value) {
                const loadedConfig = typeof data.value === 'string'
                    ? JSON.parse(data.value)
                    : data.value;

                // Migration: Handle old single wallet_id
                let wallets = loadedConfig.wallets;
                if (!wallets && loadedConfig.wallet_id) {
                    wallets = {
                        mpesa: loadedConfig.wallet_id,
                        emola: loadedConfig.wallet_id,
                        card: loadedConfig.wallet_id
                    };
                }

                setConfig({
                    ...DEFAULT_CONFIG,
                    ...loadedConfig,
                    wallets: wallets || DEFAULT_CONFIG.wallets,
                    methods: {
                        ...DEFAULT_CONFIG.methods,
                        ...loadedConfig.methods
                    }
                });
            }
        } catch (error: any) {
            console.error('Error fetching settings:', error);
            toast({
                title: 'Erro ao carregar configurações',
                description: error.message,
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            // Clean API key before saving (remove any extra whitespace)
            const cleanedConfig = {
                ...config,
                api_key: (config.api_key || '').trim().replace(/\s+/g, ' ')
            };
            
            console.log('=== SAVING DEBITO CONFIG ===');
            console.log('API Key length:', cleanedConfig.api_key.length);
            console.log('API Key first 30 chars:', cleanedConfig.api_key.substring(0, 30));
            console.log('API Key last 30 chars:', cleanedConfig.api_key.substring(cleanedConfig.api_key.length - 30));
            console.log('============================');
            
            const { error } = await supabase
                .from('system_settings')
                .upsert({
                    key: 'debito_config',
                    value: cleanedConfig as any,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'key' });

            if (error) throw error;

            toast({
                title: 'Configurações salvas',
                description: 'As configurações de pagamento foram atualizadas com sucesso.',
            });
        } catch (error: any) {
            console.error('Error saving settings:', error);
            toast({
                title: 'Erro ao salvar',
                description: error.message,
                variant: 'destructive',
            });
        } finally {
            setSaving(false);
        }
    };

    const handleTestPayment = async () => {
        // Validate configuration before testing
        if (!config.api_key || config.api_key.trim() === '') {
            toast({
                title: 'Configuração incompleta',
                description: 'Por favor, configure a API Key antes de testar.',
                variant: 'destructive',
            });
            return;
        }

        if (!config.methods?.[testMethod]) {
            toast({
                title: 'Método desabilitado',
                description: `O método ${testMethod} está desabilitado. Por favor, habilite-o nas configurações.`,
                variant: 'destructive',
            });
            return;
        }

        if (testMethod !== 'card' && (!config.wallets?.[testMethod] || config.wallets[testMethod].trim() === '')) {
            toast({
                title: 'Carteira não configurada',
                description: `Por favor, configure o ID da carteira para ${testMethod} antes de testar.`,
                variant: 'destructive',
            });
            return;
        }

        if (!testPhone && (testMethod === 'mpesa' || testMethod === 'emola')) {
            toast({
                title: 'Telefone necessário',
                description: 'Por favor, insira um número de telefone para testar pagamentos móveis.',
                variant: 'destructive',
            });
            return;
        }

        // Validate amount
        const amountValue = parseFloat(testAmount);
        if (isNaN(amountValue) || amountValue <= 0) {
            toast({
                title: 'Valor inválido',
                description: 'Por favor, insira um valor válido maior que zero.',
                variant: 'destructive',
            });
            return;
        }

        setTesting(true);
        try {
            // Prepare request body
            const requestBody: any = {
                amount: amountValue,
                mzn_amount: amountValue, // Add MZN amount explicitly
                paymentMethod: testMethod,
                companyId: 'TEST_PAYMENT', // Use test ID as expected by function
                planId: 'TEST', // Use test ID as expected by function
                currency: 'MZN' // Add currency explicitly
            };
            
            // Only include phoneNumber if provided (required for mobile payments)
            if (testPhone && (testMethod === 'mpesa' || testMethod === 'emola')) {
                requestBody.phoneNumber = testPhone;
            }

            console.log('Sending test payment request:', requestBody);

            // Use fetch directly to get full error response details
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const { data: { session }, error: sessionError } = await supabase.auth.getSession();
            const accessToken = session?.access_token;

            // Check if user is authenticated
            if (!accessToken || !session) {
                console.error('=== AUTHENTICATION ERROR ===');
                console.error('No valid session found. User might need to log in again.');
                console.error('Session error:', sessionError);
                throw new Error('Sessão expirada. Por favor, faça login novamente e tente novamente.');
            }

            console.log('Auth token present:', !!accessToken);
            console.log('Auth token length:', accessToken?.length || 0);
            console.log('Auth token preview:', accessToken?.substring(0, 30) + '...');

            // Add timeout controller for fetch request (60 seconds)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => {
                console.error('=== FRONTEND REQUEST TIMEOUT ===');
                console.error('Request took longer than 60 seconds. Aborting...');
                controller.abort();
            }, 60000); // 60 seconds timeout

            let response;
            try {
                response = await fetch(`${supabaseUrl}/functions/v1/create-payment`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${accessToken}`,
                        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY || ''
                    },
                    body: JSON.stringify(requestBody),
                    signal: controller.signal
                });
                
                clearTimeout(timeoutId); // Clear timeout if request completes
            } catch (fetchError: any) {
                clearTimeout(timeoutId); // Clear timeout on error
                
                if (fetchError?.name === 'AbortError') {
                    console.error('Request was aborted due to timeout');
                    throw new Error('A requisição demorou mais de 60 segundos e foi cancelada. Isso pode indicar que a API do Debito não está respondendo. Verifique os logs da Edge Function no Supabase Dashboard.');
                }
                throw fetchError;
            }

            const responseText = await response.text();
            console.log('Raw Response Status:', response.status);
            console.log('Raw Response Text:', responseText);

            let responseData;
            try {
                responseData = JSON.parse(responseText);
                console.log('Parsed Response Data:', responseData);
            } catch (e) {
                console.error('Failed to parse response as JSON:', e);
                throw new Error(`Servidor retornou resposta inválida: ${responseText.substring(0, 200)}`);
            }

            // Check for success first (prioritize success indicators over status code)
            // This handles cases where CORS might affect response.ok but the function actually succeeded
            const isSuccess = responseData.success === true || responseData.checkout_url || responseData.transaction_id;
            
            if (!isSuccess && (!response.ok || responseData.error)) {
                // Error case - only if NOT success
                const errorMessage = responseData.error || responseData.message || `Erro ${response.status}: ${response.statusText}`;
                
                // Log completo para debug
                console.error('=== ERRO DETALHADO DA FUNÇÃO create-payment ===');
                console.error('Status Code:', response.status);
                console.error('Error Message:', errorMessage);
                console.error('Full Response Data:', JSON.stringify(responseData, null, 2));
                console.error('Request Body Sent:', JSON.stringify(requestBody, null, 2));
                console.error('Response Source:', responseData.source || 'Unknown');
                
                // Special handling for 401 errors (Authentication)
                if (response.status === 401) {
                    let authErrorMsg = 'Erro de autenticação. ';
                    
                    if (responseData.source === 'Supabase Authentication') {
                        authErrorMsg += 'Sua sessão expirou ou o token é inválido. Por favor, faça login novamente e tente novamente.';
                    } else if (responseData.source === 'API do Debito') {
                        authErrorMsg += 'A chave API do Debito está incorreta ou expirada. Verifique as credenciais nas configurações.';
                    } else {
                        authErrorMsg += errorMessage || 'Token de autenticação inválido ou expirado.';
                    }
                    
                    console.error('401 Authentication Error:', {
                        source: responseData.source,
                        message: errorMessage,
                        details: responseData.details
                    });
                    
                    throw new Error(authErrorMsg);
                }
                
                // Try to determine error source
                let errorSource = responseData.source || 'API do Debito'; // Default - most payment errors come from Debito API
                if (errorMessage.includes('JWT') || errorMessage.includes('401') || errorMessage.includes('autenticação') || errorMessage.includes('Unauthorized') || errorMessage.includes('Token')) {
                    if (response.status === 401) {
                        errorSource = 'Autenticação - Token inválido ou expirado';
                    } else {
                        errorSource = 'API do Debito - Autenticação (Chave API inválida)';
                    }
                } else if (errorMessage.includes('Transaction Reference') || errorMessage.includes('Length Should Be') || errorMessage.includes('Reference')) {
                    errorSource = 'API do Debito - Validação';
                } else if (errorMessage.includes('Debito') || errorMessage.includes('debito') || errorMessage.includes('API') || errorMessage.includes('wallet')) {
                    errorSource = 'API do Debito';
                } else if (errorMessage.includes('configuration') || errorMessage.includes('Config') || errorMessage.includes('not found')) {
                    errorSource = 'Configuração do Supabase';
                } else if (errorMessage.includes('Company') || errorMessage.includes('Plan') || errorMessage.includes('Invoice')) {
                    errorSource = 'Dados do Supabase';
                }
                
                // Provide more context about where the error might be coming from
                let detailedError = `[${errorSource}] ${errorMessage}`;
                if (responseData.details) {
                    detailedError += `\n\nDetalhes: ${responseData.details}`;
                }
                if (responseData.stack) {
                    console.error('Error stack trace:', responseData.stack);
                    detailedError += `\n\nStack: ${responseData.stack.substring(0, 500)}`;
                }
                
                // Log error source for debugging
                console.error('Origem do erro identificada:', errorSource);
                console.error('===========================================');
                
                throw new Error(detailedError);
            }

            // Success case - either explicitly success or no error detected
            console.log('✓ Payment request succeeded:', responseData);
            const data = responseData;

            if (testMethod === 'card' && data?.checkout_url) {
                window.open(data.checkout_url, '_blank');
                toast({
                    title: 'Teste Iniciado',
                    description: 'A página de pagamento foi aberta numa nova aba.',
                });
            } else {
                toast({
                    title: 'Teste com Sucesso!',
                    description: `Resposta: ${JSON.stringify(data)}`,
                });
            }

        } catch (error: any) {
            console.error('=== TEST PAYMENT ERROR ===');
            console.error('Error:', error);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
            
            // Extract error message with source if available
            let errorDisplay = error.message || 'Erro desconhecido';
            
            // Show detailed error in toast
            toast({
                title: 'Falha no Teste',
                description: errorDisplay,
                variant: 'destructive',
                duration: 10000, // Show for 10 seconds so user can read it
            });
            
            // Also log to console for debugging
            console.error('Error displayed to user:', errorDisplay);
            console.error('==========================');
        } finally {
            setTesting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[50vh]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6 p-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Configurações de Pagamento</h1>
                <p className="text-muted-foreground mt-2">
                    Gerencie as credenciais e métodos de pagamento do Debito.co.mz
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Credenciais da API</CardTitle>
                    <CardDescription>
                        Insira o Token de Acesso Pessoal (PAT) do Debito.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="apiKey">Debito API Key (PAT)</Label>
                        <Input
                            id="apiKey"
                            type="password"
                            value={config.api_key}
                            onChange={(e) => setConfig({ ...config, api_key: e.target.value })}
                            placeholder="ex: eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9..."
                        />
                        <p className="text-sm text-muted-foreground">
                            Gere este token no painel administrativo do Debito.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Carteiras e Métodos</CardTitle>
                    <CardDescription>
                        Configure os IDs das carteiras para cada método de pagamento.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* M-Pesa */}
                    <div className="p-4 border rounded-lg space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                                <div className="p-2 bg-red-100 rounded-lg">
                                    <Smartphone className="h-6 w-6 text-red-600" />
                                </div>
                                <div>
                                    <p className="font-medium">M-Pesa (Vodacom)</p>
                                    <p className="text-sm text-muted-foreground">Pagamentos móveis via C2B</p>
                                </div>
                            </div>
                            <Switch
                                checked={config.methods.mpesa}
                                onCheckedChange={(checked) => setConfig({
                                    ...config,
                                    methods: { ...config.methods, mpesa: checked }
                                })}
                            />
                        </div>
                        {config.methods.mpesa && (
                            <div className="ml-14">
                                <Label htmlFor="mpesaWallet">ID da Carteira M-Pesa</Label>
                                <Input
                                    id="mpesaWallet"
                                    value={config.wallets.mpesa}
                                    onChange={(e) => setConfig({
                                        ...config,
                                        wallets: { ...config.wallets, mpesa: e.target.value }
                                    })}
                                    placeholder="ID da Carteira para M-Pesa"
                                    className="mt-1"
                                />
                            </div>
                        )}
                    </div>

                    {/* eMola */}
                    <div className="p-4 border rounded-lg space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                                <div className="p-2 bg-orange-100 rounded-lg">
                                    <Smartphone className="h-6 w-6 text-orange-600" />
                                </div>
                                <div>
                                    <p className="font-medium">eMola (Movitel)</p>
                                    <p className="text-sm text-muted-foreground">Pagamentos móveis via C2B</p>
                                </div>
                            </div>
                            <Switch
                                checked={config.methods.emola}
                                onCheckedChange={(checked) => setConfig({
                                    ...config,
                                    methods: { ...config.methods, emola: checked }
                                })}
                            />
                        </div>
                        {config.methods.emola && (
                            <div className="ml-14">
                                <Label htmlFor="emolaWallet">ID da Carteira eMola</Label>
                                <Input
                                    id="emolaWallet"
                                    value={config.wallets.emola}
                                    onChange={(e) => setConfig({
                                        ...config,
                                        wallets: { ...config.wallets, emola: e.target.value }
                                    })}
                                    placeholder="ID da Carteira para eMola"
                                    className="mt-1"
                                />
                            </div>
                        )}
                    </div>

                    {/* Card */}
                    <div className="p-4 border rounded-lg space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                                <div className="p-2 bg-blue-100 rounded-lg">
                                    <CreditCard className="h-6 w-6 text-blue-600" />
                                </div>
                                <div>
                                    <p className="font-medium">Cartão de Crédito/Débito</p>
                                    <p className="text-sm text-muted-foreground">Visa, Mastercard via Gateway</p>
                                </div>
                            </div>
                            <Switch
                                checked={config.methods.card}
                                onCheckedChange={(checked) => setConfig({
                                    ...config,
                                    methods: { ...config.methods, card: checked }
                                })}
                            />
                        </div>
                        {config.methods.card && (
                            <div className="ml-14">
                                <Label htmlFor="cardWallet">ID da Carteira Cartão</Label>
                                <Input
                                    id="cardWallet"
                                    value={config.wallets.card}
                                    onChange={(e) => setConfig({
                                        ...config,
                                        wallets: { ...config.wallets, card: e.target.value }
                                    })}
                                    placeholder="ID da Carteira para Cartão"
                                    className="mt-1"
                                />
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <TestTube className="h-5 w-5" />
                        Testar Integração
                    </CardTitle>
                    <CardDescription>
                        Simule um pagamento para verificar se as credenciais estão corretas.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label>Método de Teste</Label>
                            <select
                                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                value={testMethod}
                                onChange={(e) => setTestMethod(e.target.value)}
                            >
                                <option value="mpesa">M-Pesa</option>
                                <option value="emola">eMola</option>
                                <option value="card">Cartão</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <Label>Valor (MT)</Label>
                            <Input
                                type="number"
                                value={testAmount}
                                onChange={(e) => setTestAmount(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Telefone (apenas Mobile)</Label>
                            <Input
                                placeholder="84xxxxxxx (9 dígitos)"
                                value={testPhone}
                                onChange={(e) => setTestPhone(e.target.value)}
                            />
                        </div>
                    </div>
                    <Button
                        variant="secondary"
                        className="w-full"
                        onClick={handleTestPayment}
                        disabled={testing}
                    >
                        {testing ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Processando Teste...
                            </>
                        ) : (
                            'Executar Pagamento de Teste'
                        )}
                    </Button>
                </CardContent>
            </Card>

            <div className="flex justify-end">
                <Button onClick={handleSave} disabled={saving} size="lg">
                    {saving ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Salvando...
                        </>
                    ) : (
                        <>
                            <Save className="mr-2 h-4 w-4" />
                            Salvar Configurações
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
