import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  Plus,
  Search,
  Users,
  Shield,
  User,
  Mail,
  Phone,
  Trash2,
  Edit,
  UserCheck,
  UserX,
  Crown,
  Key
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface UserProfile {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  created_at: string;
  role: 'admin' | 'user' | 'manager';
  status?: 'active' | 'pending';
}

export default function UsersManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [inviteForm, setInviteForm] = useState({ email: '', phone: '', role: 'user' as 'admin' | 'manager' | 'user' });
  const [sendingInvite, setSendingInvite] = useState(false);

  useEffect(() => {
    async function fetchData() {
      if (!user) return;

      // Get current user's profile and role
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.company_id) {
        setCompanyId(profile.company_id);

        // Get current user's role
        // Get current user's role
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id);

        const roles = userRoles?.map(r => r.role) || [];
        const highestRole = roles.includes('admin') ? 'admin'
          : roles.includes('manager') ? 'manager'
            : 'user';

        setCurrentUserRole(highestRole);

        // Get all users from the same company via RPC
        const { data: companyUsers } = await supabase
          .rpc('get_company_users' as any);

        if (companyUsers) {
          // Get roles and emails for existing users
          // companyUsers already has everything we need from RPC
          // Deduplicate users, keeping the one with the highest role
          const uniqueUsersMap = new Map();
          const roleHierarchy = { admin: 3, manager: 2, user: 1 };

          (companyUsers as any[]).forEach((u) => {
            const existing = uniqueUsersMap.get(u.id);
            const currentRoleScore = roleHierarchy[u.role as keyof typeof roleHierarchy] || 0;

            if (!existing) {
              uniqueUsersMap.set(u.id, u);
            } else {
              const existingRoleScore = roleHierarchy[existing.role as keyof typeof roleHierarchy] || 0;
              if (currentRoleScore > existingRoleScore) {
                uniqueUsersMap.set(u.id, u);
              }
            }
          });

          const usersWithDetails = Array.from(uniqueUsersMap.values()).map((u: any) => ({
            ...u,
            status: 'active' as const
          }));

          // Get pending invitations
          const { data: invitations } = await supabase
            .from('user_invitations' as any)
            .select('id, email, role, phone, created_at, status')
            .eq('company_id', profile.company_id)
            .eq('status', 'pending');

          const pendingUsers: UserProfile[] = (invitations as any[] || []).map(inv => ({
            id: inv.id,
            full_name: 'Convidado (Pendente)',
            email: inv.email,
            phone: inv.phone,
            created_at: inv.created_at,
            role: inv.role as 'admin' | 'user' | 'manager',
            status: 'pending'
          }));

          setUsers([...usersWithDetails, ...pendingUsers]);
        }
      }
      setLoading(false);
    }
    fetchData();
  }, [user]);

  const updateUserRole = async (userId: string, newRole: 'admin' | 'user' | 'manager') => {
    const { error } = await supabase
      .from('user_roles')
      .update({ role: newRole })
      .eq('user_id', userId);

    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar o papel', variant: 'destructive' });
    } else {
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
      toast({ title: 'Papel atualizado com sucesso' });
    }
  };

  const revokeInvitation = async (invitationId: string) => {
    const { error } = await supabase
      .from('user_invitations' as any)
      .delete()
      .eq('id', invitationId);

    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível cancelar o convite', variant: 'destructive' });
    } else {
      setUsers(prev => prev.filter(u => u.id !== invitationId));
      toast({ title: 'Convite cancelado com sucesso' });
    }
  };

  const getRoleBadge = (role: string, status?: string) => {
    if (status === 'pending') {
      return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-200"><Mail className="w-3 h-3 mr-1" />Pendente</Badge>;
    }
    switch (role) {
      case 'admin':
        return <Badge className="bg-primary text-white"><Crown className="w-3 h-3 mr-1" />Administrador</Badge>;
      case 'manager':
        return <Badge className="bg-blue-500 text-white"><Shield className="w-3 h-3 mr-1" />Gestor</Badge>;
      default:
        return <Badge variant="secondary"><User className="w-3 h-3 mr-1" />Utilizador</Badge>;
    }
  };

  const getRolePermissions = (role: string) => {
    switch (role) {
      case 'admin':
        return [
          { label: 'Ver todos os módulos', allowed: true },
          { label: 'Criar, editar, eliminar', allowed: true },
          { label: 'Gerir configurações', allowed: true },
          { label: 'Gerir utilizadores', allowed: true },
        ];
      case 'manager':
        return [
          { label: 'Ver todos os módulos', allowed: true },
          { label: 'Criar, editar, eliminar', allowed: true },
          { label: 'Gerir configurações', allowed: false },
          { label: 'Gerir utilizadores', allowed: false },
        ];
      default:
        return [
          { label: 'Ver todos os módulos', allowed: true },
          { label: 'Criar e editar dados', allowed: true },
          { label: 'Eliminar dados', allowed: false },
          { label: 'Acesso às configurações', allowed: false },
        ];
    }
  };

  const filtered = users.filter(u =>
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const isAdmin = currentUserRole === 'admin';
  const canInvite = currentUserRole === 'admin' || currentUserRole === 'manager';

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;

    setSendingInvite(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-user-invitation', {
        body: {
          email: inviteForm.email,
          phone: inviteForm.phone,
          role: inviteForm.role,
          company_id: companyId
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      toast({
        title: 'Convite enviado!',
        description: `Convite enviado para ${inviteForm.email}`
      });

      setIsInviteDialogOpen(false);
      setInviteForm({ email: '', phone: '', role: 'user' });
    } catch (error: any) {
      // Melhor mensagem: o Supabase devolve uma Response em error.context quando a function retorna non-2xx
      let description = error?.message || 'Falha ao enviar convite';
      try {
        const res: Response | undefined = error?.context;
        if (res) {
          const json = await res.clone().json().catch(() => null);
          if (json?.error) description = json.error;
        }
      } catch {
        // ignore parsing errors
      }
      toast({
        title: 'Erro',
        description,
        variant: 'destructive'
      });
    } finally {
      setSendingInvite(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Gestão de Utilizadores
          </h1>
          <p className="text-muted-foreground">Gerir utilizadores e permissões de acesso</p>
        </div>
        {canInvite && (
          <div className="flex gap-2">
            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Mail className="mr-2 h-4 w-4" />
                  Convidar Utilizador
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Convidar Novo Utilizador</DialogTitle>
                  <CardDescription>
                    Envie um convite por email para adicionar um novo membro à equipe.
                  </CardDescription>
                </DialogHeader>
                <form onSubmit={handleSendInvite} className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      required
                      placeholder="email@exemplo.com"
                      value={inviteForm.email}
                      onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone (Opcional)</Label>
                    <Input
                      placeholder="+258 84 123 4567"
                      value={inviteForm.phone}
                      onChange={e => setInviteForm({ ...inviteForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Função</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      value={inviteForm.role}
                      onChange={e => setInviteForm({ ...inviteForm, role: e.target.value as any })}
                    >
                      <option value="user">Utilizador</option>
                      <option value="manager">Gestor</option>
                      {isAdmin && <option value="admin">Administrador</option>}
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {inviteForm.role === 'admin' && 'Acesso total ao sistema.'}
                      {inviteForm.role === 'manager' && 'Pode gerir utilizadores e configurações.'}
                      {inviteForm.role === 'user' && 'Acesso básico para criar e editar registros.'}
                    </p>
                  </div>
                  <Button type="submit" className="w-full" disabled={sendingInvite}>
                    {sendingInvite ? 'Enviando...' : 'Enviar Convite'}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {/* Permissions Info */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Crown className="h-4 w-4 text-primary" />
              Administrador
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-1">
            {getRolePermissions('admin').map((perm, i) => (
              <div key={i} className="flex items-center gap-2">
                {perm.allowed ? <UserCheck className="h-3 w-3 text-green-500" /> : <UserX className="h-3 w-3 text-red-500" />}
                <span className={perm.allowed ? 'text-foreground' : 'text-muted-foreground line-through'}>{perm.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-500" />
              Gestor
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-1">
            {getRolePermissions('manager').map((perm, i) => (
              <div key={i} className="flex items-center gap-2">
                {perm.allowed ? <UserCheck className="h-3 w-3 text-green-500" /> : <UserX className="h-3 w-3 text-red-500" />}
                <span className={perm.allowed ? 'text-foreground' : 'text-muted-foreground line-through'}>{perm.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              Utilizador
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-1">
            {getRolePermissions('user').map((perm, i) => (
              <div key={i} className="flex items-center gap-2">
                {perm.allowed ? <UserCheck className="h-3 w-3 text-green-500" /> : <UserX className="h-3 w-3 text-red-500" />}
                <span className={perm.allowed ? 'text-foreground' : 'text-muted-foreground line-through'}>{perm.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Pesquisar utilizadores..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Users List */}
      <div className="space-y-4">
        {loading ? (
          [1, 2, 3].map(i => <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />)
        ) : filtered.length > 0 ? (
          filtered.map(u => (
            <Card key={u.id} className="border-border/50">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                      {u.role === 'admin' ? (
                        <Crown className="h-6 w-6 text-primary" />
                      ) : u.role === 'manager' ? (
                        <Shield className="h-6 w-6 text-blue-500" />
                      ) : (
                        <User className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{u.full_name || 'Sem nome'}</p>
                        {u.id === user?.id && (
                          <Badge variant="outline" className="text-xs">Você</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {u.email}
                        </span>
                        {u.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {u.phone}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Desde: {new Date(u.created_at).toLocaleDateString('pt-PT')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {getRoleBadge(u.role, u.status)}
                    {u.status === 'pending' ? (
                      isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                          onClick={() => revokeInvitation(u.id)}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Cancelar
                        </Button>
                      )
                    ) : (
                      isAdmin && u.id !== user?.id && (
                        <select
                          className="h-9 px-3 rounded-md border border-input bg-background text-sm"
                          value={u.role}
                          onChange={e => updateUserRole(u.id, e.target.value as 'admin' | 'user' | 'manager')}
                        >
                          <option value="user">Utilizador</option>
                          <option value="manager">Gestor</option>
                          <option value="admin">Administrador</option>
                        </select>
                      )
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="border-border/50">
            <CardContent className="p-12 text-center">
              <Users className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-medium mb-2">Nenhum utilizador encontrado</h3>
              <p className="text-muted-foreground">
                Os utilizadores da sua empresa aparecerão aqui
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {!isAdmin && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4 flex items-center gap-3">
            <Key className="h-5 w-5 text-amber-600" />
            <p className="text-sm text-amber-800">
              Apenas administradores podem alterar permissões de utilizadores.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
