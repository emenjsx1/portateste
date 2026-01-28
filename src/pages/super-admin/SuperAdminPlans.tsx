import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Check, Plus, Edit, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Plan {
  id: string;
  name: string;
  price: number;
  price_usd?: number;
  price_eur?: number;
  price_brl?: number;
  price_zar?: number;
  currency: string;
  description: string;
  departments_limit: number | null;
  users_limit: number | null;
  visitors_limit: number | null;
  has_whatsapp: boolean;
  has_email_campaigns: boolean;
  has_reports: boolean;
  has_api: boolean;
  is_active: boolean;
}

export default function SuperAdminPlans() {
  const { toast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    price: 0,
    price_usd: 0,
    price_eur: 0,
    price_brl: 0,
    price_zar: 0,
    description: '',
    departments_limit: 1,
    users_limit: 5,
    visitors_limit: 100,
    has_whatsapp: false,
    has_email_campaigns: false,
    has_reports: false,
    has_api: false,
    is_active: true
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .order('price', { ascending: true });

    if (error) {
      toast({ title: 'Erro ao carregar planos', variant: 'destructive' });
    } else {
      setPlans(data || []);
    }
    setLoading(false);
  };

  const handleSubmit = async () => {
    const planData = {
      name: formData.name,
      price: formData.price,
      price_usd: formData.price_usd || null,
      price_eur: formData.price_eur || null,
      price_brl: formData.price_brl || null,
      price_zar: formData.price_zar || null,
      description: formData.description,
      departments_limit: formData.departments_limit || null,
      users_limit: formData.users_limit || null,
      visitors_limit: formData.visitors_limit || null,
      has_whatsapp: formData.has_whatsapp,
      has_email_campaigns: formData.has_email_campaigns,
      has_reports: formData.has_reports,
      has_api: formData.has_api,
      is_active: formData.is_active
    };

    if (editingPlan) {
      const { error } = await supabase
        .from('plans')
        .update(planData)
        .eq('id', editingPlan.id);

      if (error) {
        console.error('Update Plan Error:', error);
        toast({
          title: 'Erro ao atualizar plano',
          description: error.message,
          variant: 'destructive'
        });
      } else {
        toast({ title: 'Plano atualizado com sucesso' });
      }
    } else {
      const { error } = await supabase.from('plans').insert(planData);

      if (error) {
        console.error('Insert Plan Error:', error);
        toast({
          title: 'Erro ao criar plano',
          description: error.message,
          variant: 'destructive'
        });
      } else {
        toast({ title: 'Plano criado com sucesso' });
      }
    }

    setDialogOpen(false);
    setEditingPlan(null);
    resetForm();
    fetchPlans();
  };

  const deletePlan = async (id: string) => {
    if (!confirm('Tem certeza que deseja eliminar este plano?')) return;

    const { error } = await supabase.from('plans').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro ao eliminar plano', variant: 'destructive' });
    } else {
      toast({ title: 'Plano eliminado com sucesso' });
      fetchPlans();
    }
  };

  const openEditDialog = (plan: Plan) => {
    setEditingPlan(plan);
    setFormData({
      name: plan.name,
      price: plan.price,
      price_usd: plan.price_usd || 0,
      price_eur: plan.price_eur || 0,
      price_brl: plan.price_brl || 0,
      price_zar: plan.price_zar || 0,
      description: plan.description || '',
      departments_limit: plan.departments_limit || 1,
      users_limit: plan.users_limit || 5,
      visitors_limit: plan.visitors_limit || 100,
      has_whatsapp: plan.has_whatsapp || false,
      has_email_campaigns: plan.has_email_campaigns || false,
      has_reports: plan.has_reports || false,
      has_api: plan.has_api || false,
      is_active: plan.is_active ?? true
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      price: 0,
      price_usd: 0,
      price_eur: 0,
      price_brl: 0,
      price_zar: 0,
      description: '',
      departments_limit: 1,
      users_limit: 5,
      visitors_limit: 100,
      has_whatsapp: false,
      has_email_campaigns: false,
      has_reports: false,
      has_api: false,
      is_active: true
    });
  };

  const getPlanFeatures = (plan: Plan) => {
    const features = [];
    features.push(`Até ${plan.visitors_limit || 'ilimitados'} visitantes/mês`);
    features.push(`${plan.departments_limit || 'Ilimitados'} departamento${plan.departments_limit !== 1 ? 's' : ''}`);
    if (plan.has_email_campaigns) features.push('Notificações avançadas');
    if (plan.has_reports) features.push('Relatórios completos');
    if (plan.has_whatsapp) features.push('Suporte prioritário');
    if (plan.has_api) features.push('API disponível');
    return features;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gestão de Planos</h1>
          <p className="text-muted-foreground">Criar e gerir planos SaaS</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditingPlan(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary">
              <Plus className="h-4 w-4 mr-2" />
              Novo Plano
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl overflow-y-auto max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>{editingPlan ? 'Editar Plano' : 'Novo Plano'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label>Nome do Plano</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ex: Profissional"
                  />
                </div>

                <div className="col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4 border p-4 rounded-lg bg-muted/20">
                  <div className="col-span-2 sm:col-span-3">
                    <Label className="text-base font-semibold">Preços por Moeda</Label>
                  </div>
                  <div>
                    <Label>Preço (MZN)</Label>
                    <Input
                      type="number"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Preço (USD)</Label>
                    <Input
                      type="number"
                      value={formData.price_usd}
                      onChange={(e) => setFormData({ ...formData, price_usd: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Preço (EUR)</Label>
                    <Input
                      type="number"
                      value={formData.price_eur}
                      onChange={(e) => setFormData({ ...formData, price_eur: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Preço (BRL)</Label>
                    <Input
                      type="number"
                      value={formData.price_brl}
                      onChange={(e) => setFormData({ ...formData, price_brl: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Preço (ZAR)</Label>
                    <Input
                      type="number"
                      value={formData.price_zar}
                      onChange={(e) => setFormData({ ...formData, price_zar: parseFloat(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="col-span-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Preço (USD)</Label>
                  <Input
                    type="number"
                    value={formData.price_usd}
                    onChange={(e) => setFormData({ ...formData, price_usd: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Preço (EUR)</Label>
                  <Input
                    type="number"
                    value={formData.price_eur}
                    onChange={(e) => setFormData({ ...formData, price_eur: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Preço (ZAR)</Label>
                  <Input
                    type="number"
                    value={formData.price_zar}
                    onChange={(e) => setFormData({ ...formData, price_zar: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Preço (BRL)</Label>
                  <Input
                    type="number"
                    value={formData.price_brl}
                    onChange={(e) => setFormData({ ...formData, price_brl: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Departamentos</Label>
                  <Input
                    type="number"
                    value={formData.departments_limit}
                    onChange={(e) => setFormData({ ...formData, departments_limit: parseInt(e.target.value) || null })}
                  />
                </div>
                <div>
                  <Label>Utilizadores</Label>
                  <Input
                    type="number"
                    value={formData.users_limit}
                    onChange={(e) => setFormData({ ...formData, users_limit: parseInt(e.target.value) })}
                  />
                </div>
                <div>
                  <Label>Visitantes/mês</Label>
                  <Input
                    type="number"
                    value={formData.visitors_limit}
                    onChange={(e) => setFormData({ ...formData, visitors_limit: parseInt(e.target.value) })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>WhatsApp</Label>
                  <Switch
                    checked={formData.has_whatsapp}
                    onCheckedChange={(checked) => setFormData({ ...formData, has_whatsapp: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Campanhas Email</Label>
                  <Switch
                    checked={formData.has_email_campaigns}
                    onCheckedChange={(checked) => setFormData({ ...formData, has_email_campaigns: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Relatórios</Label>
                  <Switch
                    checked={formData.has_reports}
                    onCheckedChange={(checked) => setFormData({ ...formData, has_reports: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>API</Label>
                  <Switch
                    checked={formData.has_api}
                    onCheckedChange={(checked) => setFormData({ ...formData, has_api: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Plano Ativo</Label>
                  <Switch
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                </div>
              </div>
              <Button onClick={handleSubmit} className="w-full">
                {editingPlan ? 'Atualizar' : 'Criar'} Plano
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Plans grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card key={plan.id} className="relative">
            <CardHeader className="text-center pb-2">
              <CardTitle className="text-xl">{plan.name}</CardTitle>
              <div className="mt-2">
                <span className="text-3xl font-bold">{plan.price.toLocaleString()} MT</span>
                <span className="text-muted-foreground">/mês</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1 border-b">
                  <span>Departamentos</span>
                  <span className="font-medium">
                    {plan.departments_limit || 'Ilimitados'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span>Utilizadores</span>
                  <span className="font-medium">
                    {plan.users_limit || 'Ilimitados'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span>Visitantes/mês</span>
                  <span className="font-medium">
                    {plan.visitors_limit || 'Ilimitados'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {getPlanFeatures(plan).map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <Check className="h-4 w-4 text-success" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => openEditDialog(plan)}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Editar
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground"
                  onClick={() => deletePlan(plan.id)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
