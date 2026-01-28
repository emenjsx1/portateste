import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, XCircle, UserCheck } from "lucide-react";

export default function VisitorApproval() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const initialAction = searchParams.get("action"); // 'approve' | 'reject'

    const [visitor, setVisitor] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [status, setStatus] = useState<"pending" | "approved" | "rejected" | null>(null);
    const [rejectionReason, setRejectionReason] = useState("");
    const [showRejectForm, setShowRejectForm] = useState(initialAction === "reject");

    const { toast } = useToast();

    useEffect(() => {
        async function fetchVisitor() {
            if (!id) return;
            // id is now the approval_token, not the visitor id
            // Fetch visitor by approval_token with company and manager
            const { data, error } = await supabase
                .from("visitors")
                .select("*, companies(name), managers(name)")
                .eq("approval_token", id)
                .single();

            if (error || !data) {
                console.error(error);
                setLoading(false);
                return;
            }

            setVisitor(data);
            // Verificar status atual e bloquear aprovação se já foi processado
            // Link expira após primeira aprovação/rejeição - não pode ser usado novamente
            // Se approved_at existe, significa que já foi aprovado (mesmo que status não tenha mudado)
            // Se approval_token é null, significa que já foi usado
            if (!data.approval_token) {
                // Token já foi usado - link expirado
                if (data.approved_at || data.status === "checked_in" || data.status === "checked_out") {
                    setStatus("approved");
                } else if (data.rejected_at || data.status === "rejected") {
                    setStatus("rejected");
                } else {
                    setStatus("approved"); // Default to approved if token used but status unclear
                }
            } else if (data.status === "pending" && !data.approved_at && !data.rejected_at) {
                setStatus("pending");
            } else if (data.approved_at || data.status === "checked_in" || data.status === "checked_out") {
                setStatus("approved");
            } else if (data.rejected_at || data.status === "rejected") {
                setStatus("rejected");
            } else {
                setStatus("approved");
            }

            setLoading(false);
        }
        fetchVisitor();
    }, [id]);

    const handleAction = async (action: "approve" | "reject") => {
        if (!visitor || !id) return;

        // Bloquear ação se já foi processado (evitar aprovação múltipla)
        // Verificar se approval_token já foi invalidado (null = já usado)
        if (!visitor.approval_token || visitor.status !== "pending" || visitor.approved_at || visitor.rejected_at) {
            toast({ 
                title: "Ação não permitida", 
                description: "Esta visita já foi processada (aprovada ou rejeitada). O link de aprovação expira após o primeiro uso.", 
                variant: "destructive" 
            });
            // Recarregar dados para atualizar UI
            const { data: updatedVisitor } = await supabase
                .from("visitors")
                .select("status, approved_at, rejected_at, approval_token")
                .eq("approval_token", id)
                .maybeSingle();
            if (updatedVisitor) {
                if (updatedVisitor.approved_at || updatedVisitor.status === "checked_in" || updatedVisitor.status === "checked_out") {
                    setStatus("approved");
                } else if (updatedVisitor.rejected_at || updatedVisitor.status === "rejected") {
                    setStatus("rejected");
                }
            }
            return;
        }

        setActionLoading(true);

        try {
            if (action === "approve") {
                // Use RPC function for atomic approval - ensures single-use link
                const { data: result, error } = await supabase.rpc('approve_visitor_by_token', {
                    p_approval_token: id
                });

                if (error) {
                    throw error;
                }

                if (!result.success) {
                    // RPC returned error (already processed, invalid token, etc.)
                    toast({ 
                        title: "Ação não permitida", 
                        description: result.error || "Não foi possível aprovar a visita.", 
                        variant: "destructive" 
                    });
                    
                    // Refresh visitor data
                    const { data: refreshedVisitor } = await supabase
                        .from("visitors")
                        .select("status, approved_at, rejected_at, approval_token")
                        .eq("approval_token", id)
                        .maybeSingle();
                    
                    if (refreshedVisitor) {
                        if (refreshedVisitor.approved_at || refreshedVisitor.status === "checked_in") {
                            setStatus("approved");
                            setVisitor({ ...visitor, ...refreshedVisitor });
                        } else if (refreshedVisitor.rejected_at || refreshedVisitor.status === "rejected") {
                            setStatus("rejected");
                            setVisitor({ ...visitor, ...refreshedVisitor });
                        }
                    }
                    return;
                }

                // Approval successful - update local state
                setVisitor({ ...visitor, status: "checked_in", approved_at: result.approved_at, approval_token: null });
                setStatus("approved");

                // Trigger Notification (envia email e WhatsApp com QR Code)
                await supabase.functions.invoke("send-visitor-notifications", {
                    body: {
                        visitor_id: result.visitor_id,
                        event_type: "visitor_approved",
                        company_id: visitor.company_id
                    }
                });

                toast({ 
                    title: "Sucesso", 
                    description: "Visitante aprovado e check-in realizado automaticamente!" 
                });

            } else {
                if (!rejectionReason.trim()) {
                    toast({ title: "Erro", description: "Indique o motivo da rejeição", variant: "destructive" });
                    setActionLoading(false);
                    return;
                }

                // Use RPC function for atomic rejection
                const { data: result, error } = await supabase.rpc('reject_visitor_by_token', {
                    p_approval_token: id,
                    p_rejection_reason: rejectionReason
                });

                if (error) {
                    throw error;
                }

                if (!result.success) {
                    toast({ 
                        title: "Ação não permitida", 
                        description: result.error || "Não foi possível rejeitar a visita.", 
                        variant: "destructive" 
                    });
                    return;
                }

                // Rejection successful - update local state
                setVisitor({ ...visitor, status: "rejected", rejected_at: result.rejected_at, approval_token: null });

                // Send Notification
                await supabase.functions.invoke("send-visitor-notifications", {
                    body: {
                        visitor_id: result.visitor_id,
                        event_type: "visitor_rejected",
                        company_id: visitor.company_id,
                        rejection_reason: rejectionReason
                    }
                });

                setStatus("rejected");
                toast({ title: "Visita Recusada", description: "O visitante foi notificado." });
            }
        } catch (err: any) {
            console.error(err);
            toast({ title: "Erro", description: err.message || "Erro ao processar ação.", variant: "destructive" });
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="animate-spin" /></div>;
    if (!visitor) return <div className="p-8 text-center text-red-500">Visitante não encontrado ou link inválido.</div>;

    if (status === "approved") {
        return (
            <div className="min-h-screen bg-green-50 flex items-center justify-center p-4">
                <Card className="max-w-md w-full text-center border-green-200 shadow-md">
                    <CardContent className="pt-6">
                        <div className="mx-auto h-16 w-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                            <CheckCircle className="h-10 w-10 text-green-600" />
                        </div>
                        <h1 className="text-2xl font-bold text-green-800">Visita Aprovada</h1>
                        <p className="text-green-600 mt-2">Esta visita já foi autorizada e este link de aprovação foi utilizado.</p>
                        <p className="text-sm text-green-500 mt-2">O link de aprovação expira após o primeiro uso.</p>
                        <div className="mt-6 p-4 bg-white rounded-lg border border-green-100 shadow-sm text-left">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <span className="text-gray-500">Visitante:</span>
                                <span className="font-medium">{visitor.full_name}</span>
                                <span className="text-gray-500">Empresa:</span>
                                <span className="font-medium">{visitor.company_name || "-"}</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (status === "rejected") {
        return (
            <div className="min-h-screen bg-red-50 flex items-center justify-center p-4">
                <Card className="max-w-md w-full text-center border-red-200 shadow-md">
                    <CardContent className="pt-6">
                        <div className="mx-auto h-16 w-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                            <XCircle className="h-10 w-10 text-red-600" />
                        </div>
                        <h1 className="text-2xl font-bold text-red-800">Visita Recusada</h1>
                        <p className="text-red-600 mt-2">Esta solicitação foi rejeitada e este link de aprovação foi utilizado.</p>
                        <p className="text-sm text-red-500 mt-2">O link de aprovação expira após o primeiro uso.</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 p-4 flex flex-col items-center justify-center font-sans">
            <div className="w-full max-w-lg">
                <div className="text-center mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Aprovação de Visita</h1>
                    <p className="text-gray-500 mt-1">Gerir acesso de visitante</p>
                </div>

                <Card className="shadow-lg border-gray-200">
                    <CardHeader className="bg-gray-50/50 border-b border-gray-100 pb-4">
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <UserCheck className="h-5 w-5 text-blue-600" />
                            Detalhes da Solicitação
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6 pt-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                            <div>
                                <span className="text-gray-500 block mb-1">Visitante</span>
                                <span className="font-semibold text-gray-900 text-base">{visitor.full_name}</span>
                            </div>
                            <div>
                                <span className="text-gray-500 block mb-1">Empresa Org.</span>
                                <span className="font-semibold text-gray-900 text-base">{visitor.company_name || "Particular"}</span>
                            </div>
                            <div>
                                <span className="text-gray-500 block mb-1">Telefone</span>
                                <span className="font-semibold text-gray-900">{visitor.phone}</span>
                            </div>
                            <div>
                                <span className="text-gray-500 block mb-1">Data</span>
                                <span className="font-semibold text-gray-900">{new Date(visitor.created_at).toLocaleDateString()}</span>
                            </div>
                        </div>

                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                            <span className="text-blue-600 text-xs font-bold uppercase tracking-wider block mb-2">Motivo / Notas</span>
                            <p className="text-gray-800 text-sm whitespace-pre-wrap leading-relaxed">{visitor.notes || "Sem notas adicionais."}</p>
                        </div>

                        <div className="border-t border-gray-100 pt-6">
                            {showRejectForm ? (
                                <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                                    <label className="text-sm font-medium text-gray-700 block">Motivo da Rejeição *</label>
                                    <Textarea
                                        placeholder="Explique porque a visita não pode ser autorizada..."
                                        value={rejectionReason}
                                        onChange={e => setRejectionReason(e.target.value)}
                                        className="resize-none min-h-[100px]"
                                    />
                                    <div className="flex gap-3 justify-end pt-2">
                                        <Button variant="ghost" onClick={() => setShowRejectForm(false)} disabled={actionLoading}>Cancelar</Button>
                                        <Button variant="destructive" onClick={() => handleAction("reject")} disabled={actionLoading}>
                                            {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Confirmar Recusa
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <Button
                                        className="flex-1 bg-green-600 hover:bg-green-700 text-white shadow-sm transition-all"
                                        size="lg"
                                        onClick={() => handleAction("approve")}
                                        disabled={actionLoading || status !== "pending"}
                                    >
                                        {actionLoading ? <Loader2 className="animate-spin" /> : <CheckCircle className="mr-2 h-5 w-5" />}
                                        Aprovar e Fazer Check-in
                                    </Button>
                                    <Button
                                        variant="outline"
                                        className="flex-1 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-300 transition-all"
                                        size="lg"
                                        onClick={() => setShowRejectForm(true)}
                                        disabled={actionLoading || status !== "pending"}
                                    >
                                        <XCircle className="mr-2 h-5 w-5" />
                                        Recusar
                                    </Button>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
