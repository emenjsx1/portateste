import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Plus, Search, Building2, Users, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { UpgradeModal } from '@/components/modals/UpgradeModal';

export default function Departments() {
  const { user } = useAuth();
  const { canAddDepartment, checkDepartmentLimit, isBlocked, plan } = usePlanLimits();
  const [departments, setDepartments] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isManagerDialogOpen, setIsManagerDialogOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<'limit' | 'blocked'>('limit');
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [editingDept, setEditingDept] = useState<any>(null);
  const [editingManager, setEditingManager] = useState<any>(null);
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [managerForm, setManagerForm] = useState({ name: '', email: '', phone: '', department_id: '' });
  const { toast } = useToast();

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      const { data } = await supabase.from('profiles').select('company_id').eq('id', user.id).maybeSingle();
      if (data?.company_id) setCompanyId(data.company_id);
    }
    fetchProfile();
  }, [user]);

  const fetchData = async () => {
    const [deptRes, mgrRes] = await Promise.all([
      supabase.from('departments').select('*').order('name'),
      supabase.from('managers').select('*, departments(name)').order('name')
    ]);
    if (!deptRes.error) setDepartments(deptRes.data || []);
    if (!mgrRes.error) setManagers(mgrRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleDeptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast({ title: 'Erro', description: 'Sem empresa associada', variant: 'destructive' });
      return;
    }

    if (editingDept) {
      const { error } = await supabase.from('departments').update(deptForm).eq('id', editingDept.id);
      if (error) toast({ title: 'Erro', description: 'Falha ao atualizar', variant: 'destructive' });
      else toast({ title: 'Sucesso', description: 'Departamento atualizado' });
    } else {
      const { error } = await supabase.from('departments').insert([{ ...deptForm, company_id: companyId }]);
      if (error) toast({ title: 'Erro', description: 'Falha ao criar', variant: 'destructive' });
      else toast({ title: 'Sucesso', description: 'Departamento criado' });
    }
    setIsDialogOpen(false);
    setEditingDept(null);
    setDeptForm({ name: '', description: '' });
    fetchData();
  };

  const handleManagerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast({ title: 'Erro', description: 'Sem empresa associada', variant: 'destructive' });
      return;
    }

    const payload = {
      ...managerForm,
      company_id: companyId,
      department_id: managerForm.department_id || null
    };

    if (editingManager) {
      const { error } = await supabase.from('managers').update(payload).eq('id', editingManager.id);
      if (error) toast({ title: 'Erro', description: 'Falha ao atualizar', variant: 'destructive' });
      else toast({ title: 'Sucesso', description: 'Gestor atualizado' });
    } else {
      const { error } = await supabase.from('managers').insert([payload]);
      if (error) toast({ title: 'Erro', description: 'Falha ao criar', variant: 'destructive' });
      else toast({ title: 'Sucesso', description: 'Gestor criado' });
    }
    setIsManagerDialogOpen(false);
    setEditingManager(null);
    setManagerForm({ name: '', email: '', phone: '', department_id: '' });
    fetchData();
  };

  const deleteDepartment = async (id: string) => {
    const { error } = await supabase.from('departments').delete().eq('id', id);
    if (error) toast({ title: 'Erro', description: 'Falha ao eliminar', variant: 'destructive' });
    else { toast({ title: 'Eliminado' }); fetchData(); }
  };

  const deleteManager = async (id: string) => {
    const { error } = await supabase.from('managers').delete().eq('id', id);
    if (error) toast({ title: 'Erro', description: 'Falha ao eliminar', variant: 'destructive' });
    else { toast({ title: 'Eliminado' }); fetchData(); }
  };

  const openEditDept = (dept: any) => {
    setEditingDept(dept);
    setDeptForm({ name: dept.name, description: dept.description || '' });
    setIsDialogOpen(true);
  };

  const openEditManager = (mgr: any) => {
    setEditingManager(mgr);
    setManagerForm({ name: mgr.name, email: mgr.email || '', phone: mgr.phone || '', department_id: mgr.department_id || '' });
    setIsManagerDialogOpen(true);
  };

  const filtered = departments.filter(d => d.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Departamentos e Gestores</h1>
          <p className="text-muted-foreground">Gestão de departamentos e responsáveis</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isDialogOpen} onOpenChange={(v) => { setIsDialogOpen(v); if (!v) { setEditingDept(null); setDeptForm({ name: '', description: '' }); } }}>
            <DialogTrigger asChild>
              <Button onClick={(e) => {
                if (isBlocked) {
                  e.preventDefault();
                  setUpgradeReason('blocked');
                  setShowUpgradeModal(true);
                  return;
                }
                if (!canAddDepartment && !editingDept) {
                  e.preventDefault();
                  setUpgradeReason('limit');
                  setShowUpgradeModal(true);
                  return;
                }
              }}><Plus className="mr-2 h-4 w-4" />Departamento</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingDept ? 'Editar' : 'Novo'} Departamento</DialogTitle>
                <DialogDescription>
                  Preencha os dados abaixo para {editingDept ? 'editar o' : 'criar um novo'} departamento.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleDeptSubmit} className="space-y-4">
                <div><Label>Nome</Label><Input value={deptForm.name} onChange={e => setDeptForm({ ...deptForm, name: e.target.value })} required /></div>
                <div><Label>Descrição</Label><Textarea value={deptForm.description} onChange={e => setDeptForm({ ...deptForm, description: e.target.value })} /></div>
                <Button type="submit" className="w-full">{editingDept ? 'Atualizar' : 'Criar'}</Button>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isManagerDialogOpen} onOpenChange={(v) => { setIsManagerDialogOpen(v); if (!v) { setEditingManager(null); setManagerForm({ name: '', email: '', phone: '', department_id: '' }); } }}>
            <DialogTrigger asChild>
              <Button variant="outline"><Plus className="mr-2 h-4 w-4" />Gestor</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingManager ? 'Editar' : 'Novo'} Gestor</DialogTitle>
                <DialogDescription>
                  Preencha os dados abaixo para {editingManager ? 'editar o' : 'adicionar um novo'} gestor.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleManagerSubmit} className="space-y-4">
                <div><Label>Nome</Label><Input value={managerForm.name} onChange={e => setManagerForm({ ...managerForm, name: e.target.value })} required /></div>
                <div><Label>Email</Label><Input type="email" value={managerForm.email} onChange={e => setManagerForm({ ...managerForm, email: e.target.value })} /></div>
                <div><Label>Telefone</Label><Input value={managerForm.phone} onChange={e => setManagerForm({ ...managerForm, phone: e.target.value })} /></div>
                <div>
                  <Label>Departamento</Label>
                  <select className="w-full h-10 px-3 rounded-md border border-input bg-background" value={managerForm.department_id} onChange={e => setManagerForm({ ...managerForm, department_id: e.target.value })}>
                    <option value="">Selecionar...</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <Button type="submit" className="w-full">{editingManager ? 'Atualizar' : 'Criar'}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Pesquisar departamentos..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" /></div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Departments */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" />Departamentos ({departments.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />) : filtered.length > 0 ? filtered.map(d => (
              <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-muted/50 rounded-lg gap-3">
                <div>
                  <p className="font-medium">{d.name}</p>
                  <p className="text-sm text-muted-foreground">{d.description || 'Sem descrição'}</p>
                </div>
                <div className="flex gap-1 self-end sm:self-auto">
                  <Button size="icon" variant="ghost" onClick={() => openEditDept(d)}><Pencil className="h-4 w-4" /></Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild><Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader><AlertDialogTitle>Eliminar departamento?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
                      <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => deleteDepartment(d.id)}>Eliminar</AlertDialogAction></AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            )) : <p className="text-center text-muted-foreground py-8">Nenhum departamento</p>}
          </CardContent>
        </Card>

        {/* Managers */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" />Gestores ({managers.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />) : managers.length > 0 ? managers.map(m => (
              <div key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-muted/50 rounded-lg gap-3">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-sm text-muted-foreground">{m.departments?.name || 'Sem departamento'} • {m.email || m.phone || 'Sem contacto'}</p>
                </div>
                <div className="flex gap-1 self-end sm:self-auto">
                  <Button size="icon" variant="ghost" onClick={() => openEditManager(m)}><Pencil className="h-4 w-4" /></Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild><Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader><AlertDialogTitle>Eliminar gestor?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
                      <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => deleteManager(m.id)}>Eliminar</AlertDialogAction></AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            )) : <p className="text-center text-muted-foreground py-8">Nenhum gestor</p>}
          </CardContent>
        </Card>
      </div>

      <UpgradeModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        reason={upgradeReason}
        currentPlan={plan?.name}
        limitInfo={upgradeReason === 'limit' ? checkDepartmentLimit() : undefined}
        resourceType="departamentos"
      />
    </div>
  );
}
