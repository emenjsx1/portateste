import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Search,
  MessageSquare,
  Building2,
  Phone,
  Wifi,
  WifiOff,
  RefreshCw,
  Trash2,
  Eye,
  Signal,
  Send,
  Plus,
  LayoutDashboard
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { WhatsAppInstanceModal } from '@/components/modals/WhatsAppInstanceModal';
import { NewWhatsAppInstanceModal } from '@/components/modals/NewWhatsAppInstanceModal';
import { useNavigate } from 'react-router-dom';

interface WhatsAppInstance {
  id: string;
  instance_name: string;
  phone_number: string | null;
  status: string | null;
  company_id: string;
  created_at: string;
  company?: {
    name: string;
    website: string | null;
  };
}

export default function SuperAdminWhatsApp() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedInstance, setSelectedInstance] = useState<WhatsAppInstance | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isNewInstanceModalOpen, setIsNewInstanceModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchData();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('whatsapp-instances-changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'whatsapp_instances'
      }, () => {
        console.log('Realtime update for instances');
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [instancesRes, companiesRes] = await Promise.all([
        supabase.from('whatsapp_instances').select('*, companies(name, website)').order('created_at', { ascending: false }),
        supabase.from('companies').select('id, name').order('name')
      ]);

      if (instancesRes.error) throw instancesRes.error;
      if (companiesRes.error) throw companiesRes.error;

      const instancesData = instancesRes.data || [];
      const companiesData = companiesRes.data || [];

      setInstances(instancesData);
      setCompanies(companiesData);

      return { instances: instancesData, companies: companiesData };
    } catch (error: any) {
      toast({ title: 'Erro ao carregar dados', description: error.message, variant: 'destructive' });
      return { instances: [], companies: [] };
    } finally {
      setLoading(false);
    }
  };

  const deleteInstance = async (id: string) => {
    if (!confirm('Tem certeza que deseja eliminar esta instância?')) return;

    try {
      const { error } = await supabase.from('whatsapp_instances').delete().eq('id', id);
      if (error) throw error;

      toast({ title: 'Instância eliminada com sucesso' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Erro ao eliminar instância', description: error.message, variant: 'destructive' });
    }
  };

  const handleRefreshStatus = async (id: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'get-status', instance_id: id }
      });
      if (error) throw error;
      toast({ title: 'Status atualizado' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Erro ao atualizar status', description: error.message, variant: 'destructive' });
    }
  };

  const handleDisconnect = async (id: string) => {
    if (!confirm('Tem certeza que deseja desconectar esta instância?')) return;
    try {
      const { error } = await supabase.functions.invoke('whatsapp', {
        body: { action: 'logout', instance_id: id }
      });
      if (error) throw error;
      toast({ title: 'Instância desconectada' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Erro ao desconectar', description: error.message, variant: 'destructive' });
    }
  };

  const handleResetInstance = async (id: string) => {
    const instance = instances.find(i => i.id === id);
    if (!instance) return;

    if (!confirm(`Deseja reiniciar a conexão da instância "${instance.instance_name}"? Isso forçará um novo QR Code.`)) return;

    try {
      setLoading(true);
      // 1. Logout/Disconnect first
      await supabase.functions.invoke('whatsapp', {
        body: { action: 'logout', instance_id: id }
      });

      // 2. Re-create/Sync
      const { error: createError } = await supabase.functions.invoke('whatsapp', {
        body: {
          action: 'create-instance',
          instance_name: instance.instance_name,
          company_id: instance.company_id
        }
      });

      if (createError) throw createError;

      toast({ title: 'Conexão reiniciada', description: 'O QR Code foi regenerado.' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Erro ao reiniciar', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateInstance = async (data: { instance_name: string; company_id: string | null }) => {
    setIsCreating(true);
    try {
      const { data: response, error } = await supabase.functions.invoke('whatsapp', {
        body: {
          action: 'create-instance',
          instance_name: data.instance_name,
          company_id: data.company_id
        }
      });

      if (error) {
        if (error.status === 409 || (error as any).code === '409' || (error as any).error === 'INSTANCE_NAME_IN_USE') {
          toast({
            title: 'Nome em uso',
            description: 'Esta instância já existe no Evolution API. Por favor, use um nome diferente.',
            variant: 'destructive'
          });
          return;
        }

        if ((error as any).error === 'DATABASE_ERROR') {
          toast({
            title: 'Erro de Base de Dados',
            description: (error as any).message || 'Falha ao sincronizar com a base de dados.',
            variant: 'destructive'
          });
          return;
        }

        throw error;
      }
      toast({ title: 'Instância criada com sucesso' });
      setIsNewInstanceModalOpen(false);

      // Fetch fresh data and get the result
      const result = await fetchData();
      if (result && result.instances) {
        // Find the newly created instance by name (robust check)
        const newInstance = result.instances.find(i =>
          i.instance_name.toLowerCase().trim() === data.instance_name.toLowerCase().trim()
        );
        if (newInstance) {
          setSelectedInstance(newInstance);
          setDetailsOpen(true);
        }
      }
    } catch (error: any) {
      toast({ title: 'Erro ao criar instância', description: error.message, variant: 'destructive' });
    } finally {
      setIsCreating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'connected':
        return <Badge className="bg-success text-success-foreground"><Wifi className="h-3 w-3 mr-1" />Conectado</Badge>;
      case 'connecting':
        return <Badge variant="outline" className="text-warning border-warning"><Signal className="h-3 w-3 mr-1 animate-pulse" />Conectando</Badge>;
      default:
        return <Badge variant="secondary"><WifiOff className="h-3 w-3 mr-1" />Desconectado</Badge>;
    }
  };

  const filteredInstances = instances.filter(instance => {
    const matchesSearch =
      (instance.instance_name?.toLowerCase().includes(search.toLowerCase())) ||
      (instance.company?.name?.toLowerCase().includes(search.toLowerCase())) ||
      (instance.phone_number?.includes(search));

    const matchesStatus = statusFilter === 'all' || instance.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: instances.length,
    connected: instances.filter(i => i.status === 'connected').length,
    disconnected: instances.filter(i => i.status === 'disconnected').length,
    connecting: instances.filter(i => i.status === 'connecting').length,
  };

  // Identify system instance (Strictly ones without a company_id)
  const systemInstance = instances.find(i => i.company_id === null);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">WhatsApp Business</h1>
          <p className="text-muted-foreground">Gestão global de instâncias WhatsApp por empresa</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchData}>
            <RefreshCw className="mr-2 h-4 w-4" />Atualizar
          </Button>
          <Button onClick={() => setIsNewInstanceModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />Nova Instância
          </Button>
        </div>
      </div>

      {/* System Instance & Quick Actions */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2 border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-primary">
              <LayoutDashboard className="h-5 w-5" />
              Instância do Sistema
            </CardTitle>
            <CardDescription>Esta instância é usada para notificações globais e transmissões do Super Admin.</CardDescription>
          </CardHeader>
          <CardContent>
            {systemInstance ? (
              <div className="flex items-center justify-between p-4 bg-background rounded-xl border border-border/50 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
                    <MessageSquare className="h-6 w-6 text-success" />
                  </div>
                  <div>
                    <p className="font-bold text-lg">{systemInstance.instance_name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {getStatusBadge(systemInstance.status || 'disconnected')}
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {systemInstance.phone_number || 'Sem número'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => {
                    setSelectedInstance(systemInstance);
                    setDetailsOpen(true);
                  }}>
                    <Eye className="h-4 w-4 mr-2" /> Detalhes
                  </Button>
                  <Button size="sm" onClick={() => navigate('/super-admin/communication')}>
                    <Send className="h-4 w-4 mr-2" /> Transmissão
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 bg-background/50 rounded-xl border border-dashed border-border text-center">
                <WifiOff className="h-10 w-10 text-muted-foreground mb-3 opacity-20" />
                <p className="text-sm text-muted-foreground mb-4">Nenhuma instância do sistema configurada.</p>
                <Button variant="outline" size="sm" onClick={() => setIsNewInstanceModalOpen(true)}>
                  Configurar Agora
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Atendimento via Chat</CardTitle>
            <CardDescription>Inicie conversas em tempo real com utilizadores.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button className="w-full justify-start py-6" variant="outline" onClick={() => navigate('/super-admin/whatsapp/chat')}>
              <MessageSquare className="mr-3 h-5 w-5 text-primary" />
              <div className="text-left">
                <p className="font-medium text-sm">Abrir Live Chat</p>
                <p className="text-xs text-muted-foreground">Responder mensagens recebidas</p>
              </div>
            </Button>
            <div className="bg-muted/30 p-3 rounded-lg flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Mensagens pendentes</span>
              <Badge variant="secondary">0</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Instâncias</p>
                <p className="text-3xl font-bold">{stats.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10 text-primary"><MessageSquare className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Conectados</p>
                <p className="text-3xl font-bold text-success">{stats.connected}</p>
              </div>
              <div className="p-3 rounded-xl bg-success/10 text-success"><Wifi className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Desconectados</p>
                <p className="text-3xl font-bold text-muted-foreground">{stats.disconnected}</p>
              </div>
              <div className="p-3 rounded-xl bg-muted text-muted-foreground"><WifiOff className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Conectando</p>
                <p className="text-3xl font-bold text-warning">{stats.connecting}</p>
              </div>
              <div className="p-3 rounded-xl bg-warning/10 text-warning"><Signal className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Procurar por nome, empresa ou telefone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Todos os Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="connected">Conectado</SelectItem>
            <SelectItem value="disconnected">Desconectado</SelectItem>
            <SelectItem value="connecting">Conectando</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-primary">INSTÂNCIA</TableHead>
                <TableHead className="text-primary">EMPRESA</TableHead>
                <TableHead className="text-primary">TELEFONE</TableHead>
                <TableHead className="text-primary">STATUS</TableHead>
                <TableHead className="text-primary">CRIADA EM</TableHead>
                <TableHead className="text-primary">AÇÕES</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInstances.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhuma instância encontrada
                  </TableCell>
                </TableRow>
              ) : filteredInstances.map((instance) => (
                <TableRow key={instance.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                        <MessageSquare className="h-5 w-5 text-success" />
                      </div>
                      <div>
                        <p className="font-medium">{instance.instance_name}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-medium">
                          {
                            instance.company?.name ||
                            (instance.company_id ? (companies.find(c => c.id === instance.company_id)?.name || 'N/A') : 'Sistema (Global)')
                          }
                        </p>
                        {instance.company?.website && (
                          <p className="text-xs text-muted-foreground">{instance.company.website}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {instance.phone_number ? (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span>{instance.phone_number}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(instance.status || 'disconnected')}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(instance.created_at), 'dd/MM/yyyy HH:mm')}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Ver detalhes"
                        onClick={() => {
                          setSelectedInstance(instance);
                          setDetailsOpen(true);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Eliminar"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteInstance(instance.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <WhatsAppInstanceModal
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        instance={selectedInstance}
        onRefreshStatus={handleRefreshStatus}
        onDisconnect={handleDisconnect}
        onReset={handleResetInstance}
      />

      <NewWhatsAppInstanceModal
        open={isNewInstanceModalOpen}
        onOpenChange={setIsNewInstanceModalOpen}
        onSubmit={handleCreateInstance}
        isLoading={isCreating}
      />
    </div>
  );
}
