import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageSquare, Building2, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface NewWhatsAppInstanceModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (data: { instance_name: string; company_id: string | null }) => void;
    isLoading?: boolean;
}

export function NewWhatsAppInstanceModal({
    open,
    onOpenChange,
    onSubmit,
    isLoading
}: NewWhatsAppInstanceModalProps) {
    const [instanceName, setInstanceName] = useState('');
    const [companyId, setCompanyId] = useState<string | 'global'>('global');

    const { data: companies } = useQuery({
        queryKey: ['companies-simple'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('companies')
                .select('id, name')
                .order('name');
            if (error) throw error;
            return data;
        },
        enabled: open
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!instanceName) return;

        onSubmit({
            instance_name: instanceName,
            company_id: companyId === 'global' ? null : companyId
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <MessageSquare className="h-5 w-5 text-primary" />
                        Nova Instância WhatsApp
                    </DialogTitle>
                    <DialogDescription>
                        Crie uma nova conexão para o sistema ou para uma empresa específica.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="instance_name">Nome da Instância</Label>
                            <Input
                                id="instance_name"
                                placeholder="Ex: Sistema_Global, Vendas_EmpresaX"
                                value={instanceName}
                                onChange={(e) => setInstanceName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="company">Empresa Associada</Label>
                            <Select
                                value={companyId}
                                onValueChange={(value) => setCompanyId(value)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecione a empresa" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="global">
                                        <div className="flex items-center gap-2">
                                            <div className="h-4 w-4 bg-primary/10 rounded flex items-center justify-center">
                                                <MessageSquare className="h-3 w-3 text-primary" />
                                            </div>
                                            Sistema (Global)
                                        </div>
                                    </SelectItem>
                                    {companies?.map((company) => (
                                        <SelectItem key={company.id} value={company.id}>
                                            <div className="flex items-center gap-2">
                                                <Building2 className="h-3 w-3 text-muted-foreground" />
                                                {company.name}
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isLoading}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={isLoading || !instanceName}>
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Criar Instância
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
