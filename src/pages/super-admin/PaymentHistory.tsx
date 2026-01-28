
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface PaymentRequest {
    id: string;
    amount: number;
    payment_method: string;
    status: string;
    created_at: string;
    reference: string;
    payment_reference?: string | null;
    companies: {
        name: string;
        users: {
            name: string;
            email: string;
        } | null; // Using single owner for now
    } | null;
    plans: {
        name: string;
    } | null;
}

export default function PaymentHistory() {
    const [payments, setPayments] = useState<PaymentRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchPayments();
    }, []);

    const fetchPayments = async () => {
        try {
            setLoading(true);
            const [paymentsRes, invoicesRes] = await Promise.all([
                supabase
                    .from('payment_requests')
                    .select(`
                        id,
                        amount,
                        payment_method,
                        status,
                        created_at,
                        reference,
                        company_id,
                        plans:new_plan_id (
                            name
                        )
                    `)
                    .order('created_at', { ascending: false }),
                (supabase as any)
                    .from('invoices')
                    .select(`
                        id,
                        amount,
                        payment_method,
                        status,
                        created_at,
                        invoice_number,
                        company_id,
                        plans:plan_id (
                            name
                        )
                    `)
                    .eq('status', 'paid')
                    .order('created_at', { ascending: false })
            ]);

            if (paymentsRes.error) throw paymentsRes.error;
            const paymentsData = paymentsRes.data || [];
            const invoicesData = (invoicesRes.data || []).map((inv: any) => ({
                ...inv,
                reference: inv.invoice_number // Use invoice number as reference
            }));

            // Fetch user details using our new secure function
            const { data: fullContextUsers, error: usersError } = await (supabase as any).rpc('get_super_admin_users');

            if (usersError) console.error('Error fetching user context:', usersError);

            // Map and merge payments
            const enrichedPayments = [...paymentsData, ...invoicesData].map((payment: any) => {
                const usersList = (fullContextUsers || []) as any[];
                const companyContext = usersList.find((u: any) => u.company_id === payment.company_id);

                return {
                    ...payment,
                    companies: {
                        name: companyContext?.company_name || 'N/A',
                        users: {
                            name: companyContext?.full_name || 'N/A',
                            email: companyContext?.email || 'N/A'
                        }
                    }
                };
            });

            setPayments(enrichedPayments);

        } catch (error) {
            console.error('Error fetching payments:', error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case 'approved':
            case 'completed':
            case 'success':
                return 'bg-green-100 text-green-800';
            case 'pending':
                return 'bg-yellow-100 text-yellow-800';
            case 'rejected':
            case 'failed':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const filteredPayments = payments.filter(payment =>
        payment.companies?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.companies?.users?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.reference?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">Histórico de Pagamentos</h1>

            <Card>
                <CardHeader>
                    <CardTitle>Transações</CardTitle>
                    <div className="flex items-center space-x-2">
                        <div className="relative flex-1 max-w-sm">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por empresa, usuário ou referência..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-8"
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Data</TableHead>
                                    <TableHead>Empresa</TableHead>
                                    <TableHead>Utilizador</TableHead>
                                    <TableHead>Plano</TableHead>
                                    <TableHead>Método</TableHead>
                                    <TableHead>Referência</TableHead>
                                    <TableHead>Valor</TableHead>
                                    <TableHead>Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-center py-8">
                                            Carregando...
                                        </TableCell>
                                    </TableRow>
                                ) : filteredPayments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-center py-8">
                                            Nenhum pagamento encontrado.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredPayments.map((payment) => (
                                        <TableRow key={payment.id}>
                                            <TableCell>
                                                {format(new Date(payment.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                {payment.companies?.name || 'N/A'}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span>{payment.companies?.users?.name || 'N/A'}</span>
                                                    <span className="text-xs text-muted-foreground">{payment.companies?.users?.email}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {payment.plans?.name || 'N/A'}
                                            </TableCell>
                                            <TableCell className="capitalize">
                                                {payment.payment_method}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-muted-foreground uppercase">
                                                {payment.reference || payment.payment_reference || '-'}
                                            </TableCell>
                                            <TableCell>
                                                {new Intl.NumberFormat('pt-MZ', { style: 'currency', currency: 'MZN' }).format(payment.amount)}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={getStatusColor(payment.status)}>
                                                    {(payment.status === 'paid' || payment.status === 'approved' || payment.status === 'success' || payment.status === 'completed') ? 'Sucesso' : payment.status}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
