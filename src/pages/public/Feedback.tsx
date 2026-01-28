import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

interface Visitor {
    full_name: string;
    company_name: string | null;
    manager_name?: string;
    manager_email?: string;
    department_name?: string;
    company_id?: string;
}

export default function Feedback() {
    const { visitorId } = useParams();
    const [visitor, setVisitor] = useState<Visitor | null>(null);
    const [rating, setRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(true);
    const { toast } = useToast();

    useEffect(() => {
        async function fetchVisitor() {
            if (!visitorId) return;
            // Use secure RPC to fetch visitor details (bypassing RLS for public access)
            // @ts-ignore
            const { data, error } = await supabase
                .rpc('get_visitor_for_feedback', { visitor_id: visitorId });

            if (data && data.length > 0) {
                setVisitor(data[0] as Visitor);
            }
            setLoading(false);
        }
        fetchVisitor();
    }, [visitorId]);

    const handleSubmit = async () => {
        if (rating === 0) {
            toast({ title: 'Avaliação necessária', description: 'Por favor selecione uma classificação de 1 a 5 estrelas.', variant: 'destructive' });
            return;
        }

        setLoading(true);

        // Use secure RPC to submit feedback
        // @ts-ignore
        const { error } = await supabase.rpc('submit_visitor_feedback', {
            p_visitor_id: visitorId,
            p_rating: rating,
            p_feedback: feedback
        });

        if (error) {
            toast({ title: 'Erro', description: 'Não foi possível enviar a sua avaliação. Tente novamente.', variant: 'destructive' });
            setLoading(false);
        } else {
            // Notify department/manager about the feedback
            try {
                if (visitor?.manager_email) {
                    const ratingText = ['', 'Mau', 'Razoável', 'Bom', 'Muito Bom', 'Excelente'][rating];
                    const stars = '⭐'.repeat(rating);

                    await supabase.functions.invoke('send-email', {
                        body: {
                            to: visitor.manager_email,
                            subject: `Nova Avaliação Recebida - ${rating} Estrelas`,
                            html: `
                                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                                    <h1 style="color: #10b981; text-align: center;">🎉 Nova Avaliação!</h1>
                                    <p>Olá <strong>${visitor.manager_name}</strong>,</p>
                                    <p>Parabéns! Recebeu uma nova avaliação do visitante <strong>${visitor.full_name}</strong>.</p>
                                    
                                    <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
                                        <div style="font-size: 48px; margin-bottom: 10px;">${stars}</div>
                                        <div style="font-size: 24px; font-weight: bold; color: #1f2937;">${rating}/5 - ${ratingText}</div>
                                    </div>
                                    
                                    ${feedback ? `
                                        <div style="background-color: #eff6ff; padding: 15px; border-left: 4px solid #3b82f6; border-radius: 4px; margin: 20px 0;">
                                            <strong>Comentário:</strong>
                                            <p style="margin: 10px 0 0 0; font-style: italic;">"${feedback}"</p>
                                        </div>
                                    ` : ''}
                                    
                                    <p style="color: #10b981; font-weight: bold; text-align: center; margin-top: 30px;">Continue com o excelente trabalho! 💪</p>
                                    <hr style="border: 1px solid #e2e8f0; margin: 20px 0;" />
                                    <p style="color: #6b7280; font-size: 12px; text-align: center;">
                                        ${visitor.department_name || 'Departamento'} • ${new Date().toLocaleString('pt-PT')}
                                    </p>
                                </div>
                            `,
                            company_id: visitor.company_id
                        }
                    });
                }
            } catch (notifyError) {
                console.error('Error notifying department:', notifyError);
            }

            setSubmitted(true);
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
            </div>
        );
    }

    if (!visitor && !loading && !submitted) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-md text-center">
                    <CardContent className="pt-6">
                        <h2 className="text-xl font-semibold text-gray-900">Link Inválido</h2>
                        <p className="text-gray-500 mt-2">Não conseguimos encontrar os dados da sua visita.</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-md text-center">
                    <CardContent className="pt-12 pb-12">
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Star className="h-8 w-8 text-green-600 fill-green-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900">Obrigado!</h2>
                        <p className="text-gray-500 mt-2">A sua opinião é muito importante para nós.</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md shadow-lg">
                <CardHeader className="text-center">
                    <CardTitle className="text-2xl">Avalie a sua Visita</CardTitle>
                    <CardDescription>
                        Olá <strong>{visitor?.full_name}</strong>, como foi a sua experiência?
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex justify-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                type="button"
                                onClick={() => setRating(star)}
                                className={`p-2 rounded-full transition-colors ${rating >= star ? 'text-yellow-400' : 'text-gray-300'}`}
                            >
                                <Star className={`h-8 w-8 ${rating >= star ? 'fill-current' : ''}`} />
                            </button>
                        ))}
                    </div>

                    <div className="text-center text-sm font-medium text-gray-500">
                        {rating === 1 && 'Mau'}
                        {rating === 2 && 'Razoável'}
                        {rating === 3 && 'Bom'}
                        {rating === 4 && 'Muito Bom'}
                        {rating === 5 && 'Excelente'}
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Deixe um comentário (opcional)</label>
                        <Textarea
                            placeholder="O que achou do atendimento?"
                            className="min-h-[100px]"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                        />
                    </div>

                    <Button
                        className="w-full h-12 text-lg"
                        onClick={handleSubmit}
                        disabled={rating === 0 || loading}
                    >
                        {loading ? 'A enviar...' : 'Enviar Avaliação'}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
