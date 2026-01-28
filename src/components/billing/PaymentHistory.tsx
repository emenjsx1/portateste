import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import {
    Download,
    Calendar,
    CreditCard,
    Check,
    Clock,
    X,
    FileText,
    Filter,
    ChevronDown
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface PaymentRequest {
    id: string;
    company_id: string;
    current_plan_id: string | null;
    new_plan_id: string;
    amount: number;
    currency?: string;
    payment_method: string;
    reference: string | null;
    payment_reference: string | null;
    proof_url: string | null;
    status: string;
    notes: string | null;
    created_at: string;
    updated_at: string;
    invoice_id?: string;
    plans: {
        name: string;
    } | null;
    type: 'request' | 'invoice';
}

interface PaymentHistoryProps {
    companyId: string | null;
}

export function PaymentHistory({ companyId }: PaymentHistoryProps) {
    const [payments, setPayments] = useState<PaymentRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<string>('all');

    useEffect(() => {
        if (!companyId) return;
        fetchPayments();
    }, [companyId, statusFilter]);

    const fetchPayments = async () => {
        if (!companyId) return;
        setLoading(true);

        try {
            const sba = supabase as any;
            const [requestsRes, invoicesRes] = await Promise.all([
                sba
                    .from('payment_requests')
                    .select('*, plans:new_plan_id(name)')
                    .eq('company_id', companyId)
                    .order('created_at', { ascending: false }),
                sba
                    .from('invoices')
                    .select('*, plans:plan_id(name)')
                    .eq('company_id', companyId)
                    .order('created_at', { ascending: false })
            ]);

            const requests = (requestsRes.data || []).map((r: any) => ({ ...r, type: 'request' as const }));
            const invoices = (invoicesRes.data || []).map((i: any) => ({
                ...i,
                type: 'invoice' as const,
                reference: i.invoice_number,
                plans: i.plans
            }));

            // Filter out duplicates if a request turned into an invoice
            // Actually, keep both for now but label them properly
            const combined = [...requests, ...invoices].sort((a: any, b: any) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );

            setPayments(combined as any);
        } catch (error) {
            console.error('Error fetching history:', error);
        }
        setLoading(false);
    };

    const handleDownload = async (invoiceId: string, type: 'invoice' | 'receipt') => {
        try {
            // Use fetch directly to ensure JWT token is included correctly
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
            const { data: { session } } = await supabase.auth.getSession();
            
            const response = await fetch(`${supabaseUrl}/functions/v1/get-billing-document`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token || supabaseAnonKey}`,
                    'apikey': supabaseAnonKey
                },
                body: JSON.stringify({ invoiceId, type })
            });

            const responseText = await response.text();
            console.log('Response status:', response.status);

            if (!response.ok) {
                let errorMessage = `Erro ${response.status}: ${response.statusText}`;
                try {
                    const errorData = JSON.parse(responseText);
                    errorMessage = errorData.error || errorData.message || errorMessage;
                } catch (e) {
                    errorMessage = responseText.substring(0, 200) || errorMessage;
                }
                throw new Error(errorMessage);
            }

            let data;
            try {
                data = JSON.parse(responseText);
            } catch (parseError) {
                console.error('Failed to parse response as JSON:', parseError);
                throw new Error(`Servidor retornou resposta inválida: ${responseText.substring(0, 200)}`);
            }

            // Check if HTML fallback is available first (even if success is false)
            if (data?.fallback_html || data?.html_available || (data?.success === false && data?.fallback_html)) {
                console.log('PDF unavailable, but HTML is available. Opening HTML in new window with print dialog.');
                const htmlContent = data.fallback_html || data.html || '';
                
                // Open HTML in new window and trigger print dialog
                const newWindow = window.open('', '_blank');
                if (newWindow) {
                    newWindow.document.write(htmlContent);
                    newWindow.document.close();
                    newWindow.focus();
                    // Trigger print dialog automatically
                    setTimeout(() => {
                        newWindow.print();
                    }, 500);
                } else {
                    // Fallback if popup is blocked: download HTML
                    const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
                    const htmlUrl = window.URL.createObjectURL(htmlBlob);
                    const a = document.createElement('a');
                    a.href = htmlUrl;
                    a.download = (data.filename || `documento`).replace('.pdf', '.html');
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.URL.revokeObjectURL(htmlUrl);
                    alert('Popup bloqueado. O documento HTML foi baixado. Abra o arquivo e imprima para PDF (Ctrl+P).');
                }
                return;
            }

            // Only throw error if no fallback HTML was available
            if (data?.success === false && !data?.fallback_html && !data?.html_available) {
                const errorMessage = data.error || data.message || 'Falha ao gerar documento';
                throw new Error(errorMessage);
            }

            if (data?.pdf) {
                // Convert base64 to blob and download PDF
                const byteCharacters = atob(data.pdf);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const blob = new Blob([byteArray], { type: 'application/pdf' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = data.filename || `documento.pdf`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
            } else {
                throw new Error('Nenhum documento foi retornado pelo servidor.');
            }
        } catch (error: any) {
            console.error('Error downloading document:', error);
            const errorMessage = error?.message || 'Erro ao descarregar documento. Por favor, tente mais tarde.';
            alert(errorMessage);
        }
    };

    const getStatusBadge = (status: string) => {
        const statusConfig = {
            pending: { label: 'Pendente', variant: 'secondary' as const, color: 'bg-yellow-100 text-yellow-700', icon: Clock },
            approved: { label: 'Sucesso', variant: 'secondary' as const, color: 'bg-green-100 text-green-700', icon: Check },
            paid: { label: 'Sucesso', variant: 'secondary' as const, color: 'bg-green-100 text-green-700', icon: Check },
            rejected: { label: 'Rejeitado', variant: 'destructive' as const, color: 'bg-red-100 text-red-700', icon: X },
        };

        const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
        const Icon = config.icon;

        return (
            <Badge variant={config.variant} className={config.color}>
                <Icon className="h-3 w-3 mr-1" />
                {config.label}
            </Badge>
        );
    };

    const getPaymentMethodLabel = (method: string) => {
        const methods: Record<string, string> = {
            transfer: 'Transferência Bancária',
            mpesa: 'M-Pesa',
            emola: 'e-Mola',
            card: 'Cartão',
            cash: 'Dinheiro',
        };
        return methods[method] || method;
    };

    const formatAmount = (amount: number, currency?: string) => {
        const currencyCode = currency || 'MZN';
        let locale = 'pt-MZ';
        if (currencyCode === 'USD') locale = 'en-US';
        else if (currencyCode === 'EUR') locale = 'pt-PT';
        else if (currencyCode === 'BRL') locale = 'pt-BR';
        else if (currencyCode === 'ZAR') locale = 'en-ZA';

        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currencyCode
        }).format(amount);
    };

    if (!companyId) {
        return (
            <Card>
                <CardContent className="p-12 text-center">
                    <p className="text-muted-foreground">Sem empresa associada</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="border-border/50">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            Histórico de Pagamentos
                        </CardTitle>
                        <CardDescription>
                            Consulte todas as transações e comprovantes de pagamento
                        </CardDescription>
                    </div>

                    {/* Filter */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm">
                                <Filter className="h-4 w-4 mr-2" />
                                Filtrar
                                <ChevronDown className="h-4 w-4 ml-2" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setStatusFilter('all')}>
                                Todos
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setStatusFilter('pending')}>
                                Pendentes
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setStatusFilter('approved')}>
                                Aprovados
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setStatusFilter('rejected')}>
                                Rejeitados
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardHeader>
            <CardContent>
                {loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
                        ))}
                    </div>
                ) : payments.length > 0 ? (
                    <div className="space-y-3">
                        {payments.map((payment) => (
                            <div
                                key={payment.id}
                                className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                            >
                                <div className="flex items-center gap-4 flex-1">
                                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <CreditCard className="h-6 w-6 text-primary" />
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h4 className="font-semibold">
                                                Plano {payment.plans?.name || 'Desconhecido'}
                                            </h4>
                                            {getStatusBadge(payment.status)}
                                        </div>
                                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="h-3 w-3" />
                                                {new Date(payment.created_at).toLocaleDateString('pt-PT', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                })}
                                            </span>
                                            <span>{getPaymentMethodLabel(payment.payment_method)}</span>
                                            {payment.reference && (
                                                <span className="font-mono text-xs">Ref: {payment.reference}</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="text-right flex flex-col items-end gap-1">
                                        <p className="text-xl font-bold">
                                            {formatAmount(payment.amount, payment.currency)}
                                        </p>
                                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-mono">
                                            <span>{getPaymentMethodLabel(payment.payment_method)}</span>
                                            {(payment.reference || payment.payment_reference) && (
                                                <>
                                                    <span>•</span>
                                                    <span>{payment.reference || payment.payment_reference}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {payment.type === 'invoice' && (
                                        <div className="flex gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleDownload(payment.invoice_id || payment.id, 'invoice')}
                                            >
                                                <Download className="h-4 w-4 mr-2" />
                                                Fatura
                                            </Button>

                                            {payment.status === 'paid' && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleDownload(payment.invoice_id || payment.id, 'receipt')}
                                                >
                                                    <Download className="h-4 w-4 mr-2" />
                                                    Recibo
                                                </Button>
                                            )}
                                        </div>
                                    )}

                                    {payment.type === 'request' && payment.proof_url && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => window.open(payment.proof_url!, '_blank')}
                                        >
                                            <Download className="h-4 w-4 mr-2" />
                                            Comprovante
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-12">
                        <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
                        <h3 className="text-lg font-medium mb-2">Nenhum pagamento registado</h3>
                        <p className="text-muted-foreground text-sm">
                            {statusFilter !== 'all'
                                ? 'Nenhum pagamento encontrado com este filtro'
                                : 'Quando fizer pagamentos, eles aparecerão aqui'}
                        </p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
