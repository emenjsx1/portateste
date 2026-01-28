import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Building2, Loader2, Crown } from 'lucide-react';

interface Company {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  cnpj: string | null;
}

interface Plan {
  id: string;
  name: string;
  price: number;
}

interface EditCompanyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company: Company | null;
  onSave: () => void;
}

export function EditCompanyModal({ open, onOpenChange, company, onSave }: EditCompanyModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    website: '',
    cnpj: '',
  });

  useEffect(() => {
    if (open && company) {
      setFormData({
        name: company.name || '',
        email: company.email || '',
        phone: company.phone || '',
        city: company.city || '',
        address: company.address || '',
        website: company.website || '',
        cnpj: company.cnpj || '',
      });
      fetchPlansAndCurrentPlan();
    }
  }, [open, company]);

  const fetchPlansAndCurrentPlan = async () => {
    if (!company) return;

    // Fetch all plans
    const { data: plansData } = await supabase
      .from('plans')
      .select('id, name, price')
      .eq('is_active', true)
      .order('price');
    
    if (plansData) setPlans(plansData);

    // Fetch current company plan
    const { data: companyPlan } = await supabase
      .from('company_plans')
      .select('plan_id')
      .eq('company_id', company.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (companyPlan) {
      setCurrentPlanId(companyPlan.plan_id);
      setSelectedPlanId(companyPlan.plan_id);
    } else {
      setCurrentPlanId(null);
      setSelectedPlanId('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    setLoading(true);

    try {
      // Update company info
      const { error: companyError } = await supabase
        .from('companies')
        .update({
          name: formData.name,
          email: formData.email || null,
          phone: formData.phone || null,
          city: formData.city || null,
          address: formData.address || null,
          website: formData.website || null,
          cnpj: formData.cnpj || null,
        })
        .eq('id', company.id);

      if (companyError) throw companyError;

      // Update plan if changed
      if (selectedPlanId && selectedPlanId !== currentPlanId) {
        // Expire current plan
        await supabase
          .from('company_plans')
          .update({ status: 'expired' })
          .eq('company_id', company.id)
          .eq('status', 'active');

        // Create new plan
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);

        const { error: planError } = await supabase
          .from('company_plans')
          .insert({
            company_id: company.id,
            plan_id: selectedPlanId,
            status: 'active',
            started_at: new Date().toISOString(),
            expires_at: expiresAt.toISOString()
          });

        if (planError) throw planError;

        // Create notification
        await supabase.from('notifications').insert({
          company_id: company.id,
          type: 'billing',
          title: 'Plano atualizado',
          message: 'O administrador alterou o seu plano.',
          data: { new_plan_id: selectedPlanId }
        });
      }

      toast({ title: '✓ Empresa atualizada com sucesso' });
      onSave();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error updating company:', error);
      toast({ title: 'Erro ao atualizar empresa', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  if (!company) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            Editar Empresa
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label htmlFor="name">Nome da Empresa *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="phone">Telefone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="city">Cidade</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="cnpj">NUIT</Label>
              <Input
                id="cnpj"
                value={formData.cnpj}
                onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="address">Endereço</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                placeholder="https://exemplo.com"
              />
            </div>
          </div>

          {/* Plan Selection */}
          <div className="pt-4 border-t">
            <Label className="flex items-center gap-2 mb-2">
              <Crown className="h-4 w-4 text-amber-500" />
              Plano da Empresa
            </Label>
            <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecionar plano..." />
              </SelectTrigger>
              <SelectContent>
                {plans.map(plan => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name} - {plan.price === 0 ? 'Grátis' : `${plan.price.toLocaleString()} MZN/mês`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedPlanId && selectedPlanId !== currentPlanId && (
              <p className="text-sm text-amber-600 mt-2">
                ⚠️ O plano será alterado imediatamente e a empresa será notificada.
              </p>
            )}
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  A guardar...
                </>
              ) : (
                'Guardar Alterações'
              )}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
