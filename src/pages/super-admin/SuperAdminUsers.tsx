import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Search, Users, Edit, Calendar, CheckCircle, XCircle, Trash2, Shield } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";

export default function SuperAdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [editingUser, setEditingUser] = useState<any>(null);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: usersData, error } = await supabase.rpc('get_super_admin_users' as any);
      if (error) throw error;
      
      // Buscar roles de super admin usando a função RPC (mais seguro e eficiente)
      // Se a função RPC falhar, tentar consulta direta como fallback
      let superAdminIds = new Set<string>();
      
      const { data: superAdminIdsData, error: rpcError } = await supabase.rpc('get_super_admin_ids' as any);
      
      if (!rpcError && superAdminIdsData) {
        // Usar a função RPC se disponível
        superAdminIds = new Set(superAdminIdsData.map((r: any) => r.user_id));
        console.log('Super Admin IDs encontrados via RPC:', Array.from(superAdminIds));
      } else {
        // Fallback: tentar consulta direta
        console.warn('RPC get_super_admin_ids falhou, tentando consulta direta:', rpcError);
        const { data: superAdminRoles, error: rolesError } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'super_admin');
        
        if (rolesError) {
          console.error('Error fetching super admin roles:', rolesError);
        } else {
          superAdminIds = new Set(superAdminRoles?.map(r => r.user_id) || []);
          console.log('Super Admin IDs encontrados via consulta direta:', Array.from(superAdminIds));
        }
      }
      
      // Log para debug - ver quantos super admins foram encontrados
      console.log('Super Admin IDs encontrados:', Array.from(superAdminIds));
      console.log('Total de super admins:', superAdminIds.size);
      
      // Adicionar campo role aos utilizadores
      const usersWithRole = (usersData || []).map(user => ({
        ...user,
        role: superAdminIds.has(user.user_id) ? 'super_admin' : null
      }));
      
      // Log para debug - ver quantos foram marcados como super admin
      const markedAsSuperAdmin = usersWithRole.filter(u => u.role === 'super_admin').length;
      console.log('Utilizadores marcados como super admin:', markedAsSuperAdmin);
      
      setUsers(usersWithRole);

      const { data: plansData } = await supabase.from('plans').select('*');
      setPlans(plansData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (user: any) => {
    setEditingUser(user);
    setSelectedPlan(user.plan_id || '');
    // Format date for input type="date"
    const date = user.expires_at ? new Date(user.expires_at).toISOString().split('T')[0] : '';
    setExpiryDate(date);
  };

  const handleUpdatePlan = async () => {
    if (!editingUser) return;

    try {
      // Check if user is super admin
      const isSuperAdmin = editingUser.role === 'super_admin';

      // Super admins don't need company_id - they have unlimited plans without expiration
      if (!isSuperAdmin && !editingUser.company_id) {
        toast({ title: "Erro", description: "Utilizador não tem empresa associada.", variant: "destructive" });
        return;
      }

      // For super admins: unlimited plan, no expiration, no company_id required
      if (isSuperAdmin) {
        // Super admins have unlimited access - no need to create company_plans
        // Just update user profile or skip plan management
        toast({ title: "Sucesso", description: "Super Admin tem acesso ilimitado (sem expiração)." });
        setEditingUser(null);
        fetchData();
        return;
      }

      // For regular users: manage company_plans as before
      // 1. Expire all active plans for this company
      await supabase
        .from('company_plans')
        .update({ 
          status: 'expired',
          expires_at: new Date().toISOString()
        })
        .eq('company_id', editingUser.company_id)
        .eq('status', 'active');

      // 2. Create new active plan (only if a plan is selected)
      if (selectedPlan) {
        // Check if there's an existing pending plan for this company and plan_id
        const { data: existingPendingPlan } = await supabase
          .from('company_plans')
          .select('id')
          .eq('company_id', editingUser.company_id)
          .eq('plan_id', selectedPlan)
          .eq('status', 'pending')
          .maybeSingle();

        if (existingPendingPlan) {
          // Update existing pending plan to active
          const { error } = await supabase
            .from('company_plans')
            .update({
              status: 'active',
              expires_at: expiryDate ? new Date(expiryDate).toISOString() : null,
              started_at: new Date().toISOString()
            })
            .eq('id', existingPendingPlan.id);

          if (error) throw error;
        } else {
          // Insert new active plan
          const { error } = await supabase
            .from('company_plans')
            .insert({
              company_id: editingUser.company_id,
              plan_id: selectedPlan,
              status: 'active',
              expires_at: expiryDate ? new Date(expiryDate).toISOString() : null,
              started_at: new Date().toISOString()
            });

          if (error) throw error;
        }
      }

      toast({ title: "Sucesso", description: "Plano atualizado com sucesso." });
      setEditingUser(null);
      fetchData(); // Refresh list

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const deleteUserAccount = async (user: any) => {
    if (!window.confirm(`Tem certeza que deseja EXCLUIR PERMANENTEMENTE o utilizador ${user.full_name}? Essa ação não pode ser desfeita.`)) {
      return;
    }

    try {
      const { error } = await supabase.rpc('delete_user_account' as any, {
        target_user_id: user.user_id
      });

      if (error) throw error;

      toast({
        title: "Utilizador Excluído",
        description: `O utilizador ${user.full_name} foi removido do sistema.`
      });
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    }
  };

  const toggleBlockUser = async (user: any) => {
    try {
      const { error } = await supabase.rpc('toggle_user_block' as any, {
        target_user_id: user.user_id,
        block_status: !user.is_blocked
      });

      if (error) throw error;

      toast({
        title: user.is_blocked ? "Utilizador Desbloqueado" : "Utilizador Bloqueado",
        description: `O utilizador ${user.full_name} foi ${user.is_blocked ? 'desbloqueado' : 'bloqueado'} com sucesso.`
      });
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const toggleSuperAdmin = async (user: any) => {
    try {
      const { data: isSuperAdmin, error } = await supabase.rpc('toggle_super_admin_role' as any, {
        target_user_id: user.user_id
      });

      if (error) throw error;

      toast({
        title: isSuperAdmin ? "Utilizador Promovido" : "Utilizador Despromovido",
        description: `O utilizador ${user.full_name} agora ${isSuperAdmin ? 'é' : 'não é mais'} um Super Admin.`
      });
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const filteredUsers = users.filter(u =>
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.company_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.phone?.toLowerCase().includes(search.toLowerCase())
  );

  // Separate filtered lists for each tab
  const allUsersList = filteredUsers;
  const superAdminUsersList = filteredUsers.filter(u => u.role === 'super_admin');

  // Pagination Logic
  const totalPagesAll = Math.ceil(allUsersList.length / itemsPerPage);
  const totalPagesAdmins = Math.ceil(superAdminUsersList.length / itemsPerPage);
  
  const paginatedAllUsers = allUsersList.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  
  const paginatedAdminsUsers = superAdminUsersList.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  if (loading) return <div className="flex justify-center p-8"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Gestão de Utilizadores</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Procurar por nome, email ou empresa..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="all" className="w-full" onValueChange={() => setCurrentPage(1)}>
        <TabsList className="mb-4">
          <TabsTrigger value="all">Todos os Utilizadores</TabsTrigger>
          <TabsTrigger value="admins" className="gap-2">
            Super Admins
            <Badge variant="secondary" className="ml-1 text-xs">
              {users.filter(u => u.role === 'super_admin').length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>Utilizadores ({allUsersList.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {renderUsersTable(paginatedAllUsers)}
            </CardContent>
          </Card>
          {/* Pagination for All Users */}
          {allUsersList.length > itemsPerPage && (
            <Pagination className="mt-4">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious 
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
                {Array.from({ length: totalPagesAll }, (_, i) => i + 1).map(page => (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => setCurrentPage(page)}
                      isActive={currentPage === page}
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext 
                    onClick={() => setCurrentPage(p => Math.min(totalPagesAll, p + 1))}
                    className={currentPage === totalPagesAll ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </TabsContent>

        <TabsContent value="admins">
          <Card>
            <CardHeader>
              <CardTitle>Administradores do Sistema ({superAdminUsersList.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {renderUsersTable(paginatedAdminsUsers)}
            </CardContent>
          </Card>
          {/* Pagination for Super Admins */}
          {superAdminUsersList.length > itemsPerPage && (
            <Pagination className="mt-4">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious 
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
                {Array.from({ length: totalPagesAdmins }, (_, i) => i + 1).map(page => (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => setCurrentPage(page)}
                      isActive={currentPage === page}
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext 
                    onClick={() => setCurrentPage(p => Math.min(totalPagesAdmins, p + 1))}
                    className={currentPage === totalPagesAdmins ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );

  function renderUsersTable(usersList: any[]) {
    return (
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Utilizador</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead>Contatos</TableHead>
              <TableHead>Plano Atual</TableHead>
              <TableHead>Expira em</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usersList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                  Nenhum utilizador encontrado.
                </TableCell>
              </TableRow>
            ) : (
              usersList.map(user => (
                <TableRow key={user.user_id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        {user.avatar_url ? (
                          <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <Users className="h-4 w-4 text-primary" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{user.full_name || 'Sem nome'}</p>
                        <p className="text-xs text-muted-foreground">ID: {user.user_id?.slice(0, 8)}</p>
                        {user.role === 'super_admin' && <Badge variant="outline" className="mt-1 border-primary text-primary text-[10px] h-5">Super Admin</Badge>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{user.company_name || '-'}</p>
                      <p className="text-xs text-muted-foreground">{user.company_cnpj || ''}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col text-sm">
                      <span>{user.email}</span>
                      <span className="text-muted-foreground">{user.phone}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.subscription_status === 'active' ? 'default' : 'secondary'}>
                      {user.plan_name || 'Grátis'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.expires_at ? (
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(user.expires_at), "dd/MM/yyyy", { locale: ptBR })}
                      </div>
                    ) : '-'}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon" onClick={() => handleEditClick(user)} title="Editar Plano">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Editar Plano - {user.full_name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>Plano</Label>
                              <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Selecione um plano" />
                                </SelectTrigger>
                                <SelectContent>
                                  {plans.map(p => (
                                    <SelectItem key={p.id} value={p.id}>{p.name} - {p.price} MT</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>Data de Expiração</Label>
                              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
                            </div>
                            <Button onClick={handleUpdatePlan} className="w-full">
                              Salvar Alterações
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Button
                        variant="ghost"
                        size="icon"
                        className={user.is_blocked ? "text-success" : "text-destructive"}
                        onClick={() => toggleBlockUser(user)}
                        title={user.is_blocked ? "Desbloquear Utilizador" : "Bloquear Utilizador"}
                      >
                        {user.is_blocked ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className={user.role === 'super_admin' ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-primary"}
                        onClick={() => toggleSuperAdmin(user)}
                        title={user.role === 'super_admin' ? "Remover Super Admin" : "Promover a Super Admin"}
                      >
                        <Shield className={user.role === 'super_admin' ? "h-4 w-4 fill-primary" : "h-4 w-4"} />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => deleteUserAccount(user)}
                        title="Excluir Conta"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )))}
          </TableBody>
        </Table>
      </div>
    );
  }
}
