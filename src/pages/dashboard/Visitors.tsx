import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { PlanUpgradeModal } from '@/components/modals/PlanUpgradeModal';
import { Plus, Search, UserCheck, UserX, Users, Mail, Phone, FileText, Building2, Edit, Trash2, QrCode, Camera, CheckCircle2, Eye, Download } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { sendAutomatedNotifications } from '@/utils/notifications';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';

interface Department {
  id: string;
  name: string;
}

interface Manager {
  id: string;
  name: string;
  department_id: string | null;
  email?: string | null;
  phone?: string | null;
}

interface Visitor {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  document_type: string | null;
  document_number: string | null;
  photo_url: string | null;
  company_id: string;
  company_name: string | null;
  department_id: string | null;
  manager_id: string | null;
  notes: string | null;
  status: string;
  qr_code: string | null;
  check_in_at: string | null;
  check_out_at: string | null;
  created_at: string;
  departments: { name: string } | null;
  managers: { name: string } | null;
}

export default function Visitors() {
  const { user } = useAuth();
  const { canAddVisitor, checkVisitorLimit, isBlocked, plan } = usePlanLimits();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [editingVisitor, setEditingVisitor] = useState<Visitor | null>(null);
  const [viewingVisitor, setViewingVisitor] = useState<Visitor | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyData, setCompanyData] = useState<any>(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    document_type: 'BI',
    document_number: '',
    company_name: '',
    department_id: '',
    manager_id: '',
    notes: '',
    photo_url: ''
  });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewingDocument, setViewingDocument] = useState<string | null>(null);
  const { toast } = useToast();

  const handleOpenNewVisitor = () => {
    if (isBlocked) {
      setUpgradeModalOpen(true);
      return;
    }

    const limitCheck = checkVisitorLimit();
    if (!limitCheck.allowed) {
      setUpgradeModalOpen(true);
      return;
    }

    setIsDialogOpen(true);
  };

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      const { data } = await supabase.from('profiles').select('company_id').eq('id', user.id).maybeSingle();
      if (data?.company_id) {
        setCompanyId(data.company_id);

        // Fetch company details, departments and managers
        const [companyRes, deptRes, mgrRes] = await Promise.all([
          supabase.from('companies').select('*').eq('id', data.company_id).maybeSingle(),
          supabase.from('departments').select('id, name').eq('company_id', data.company_id).order('name'),
          supabase.from('managers').select('id, name, department_id, email, phone').eq('company_id', data.company_id).order('name')
        ]);

        if (companyRes.data) setCompanyData(companyRes.data);
        if (deptRes.data) setDepartments(deptRes.data);
        if (mgrRes.data) setManagers(mgrRes.data);
      }
    }
    fetchProfile();
  }, [user]);

  const fetchVisitors = async () => {
    const { data, error } = await supabase
      .from('visitors')
      .select('*, departments(name), managers(name)')
      .order('created_at', { ascending: false });
    if (!error) setVisitors((data || []) as unknown as Visitor[]);
    setLoading(false);
  };

  useEffect(() => { 
    fetchVisitors(); 
    
    // Subscribe to real-time updates for visitors table
    const channel = supabase
      .channel('visitors-changes')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'visitors',
          filter: companyId ? `company_id=eq.${companyId}` : undefined
        }, 
        (payload) => {
          console.log('Visitor change detected:', payload);
          // Refresh visitors list when any change occurs
          fetchVisitors();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId]);

  const resetForm = () => {
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      document_type: 'BI',
      document_number: '',
      company_name: '',
      department_id: '',
      manager_id: '',
      notes: '',
      photo_url: ''
    });
    setEditingVisitor(null);
  };

  const openEditDialog = (visitor: Visitor) => {
    setEditingVisitor(visitor);
    setFormData({
      full_name: visitor.full_name,
      email: visitor.email || '',
      phone: visitor.phone || '',
      document_type: visitor.document_type || 'BI',
      document_number: visitor.document_number || '',
      company_name: visitor.company_name || '',
      department_id: visitor.department_id || '',
      manager_id: visitor.manager_id || '',
      notes: visitor.notes || '',
      photo_url: visitor.photo_url || ''
    });
    setDocumentFile(null);
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast({ title: 'Erro', description: 'Precisa de estar associado a uma empresa', variant: 'destructive' });
      return;
    }

    let finalPhotoUrl = formData.photo_url;

    if (documentFile) {
      setUploading(true);
      const fileExt = documentFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${companyId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('visitor-documents')
        .upload(filePath, documentFile);

      if (uploadError) {
        toast({ title: 'Erro', description: 'Falha ao carregar documento', variant: 'destructive' });
        setUploading(false);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('visitor-documents')
        .getPublicUrl(filePath);

      finalPhotoUrl = publicUrl;
      setUploading(false);
    }

    let finalManagerId = formData.manager_id;

    // Smart Check-in: Automatic Load Balancing
    if (formData.manager_id === 'auto' && formData.department_id) {
      try {
        // Get all active visitors for this department
        const { data: activeVisitors } = await supabase
          .from('visitors')
          .select('manager_id')
          .eq('department_id', formData.department_id)
          .eq('status', 'checked_in');

        // Count active visitors per manager
        const managerCounts: Record<string, number> = {};
        filteredManagers.forEach(m => managerCounts[m.id] = 0);

        activeVisitors?.forEach(v => {
          if (v.manager_id && managerCounts[v.manager_id] !== undefined) {
            managerCounts[v.manager_id]++;
          }
        });

        // Find manager with minimum visitors
        let minCount = Infinity;
        let selectedManagerId = '';

        Object.entries(managerCounts).forEach(([id, count]) => {
          if (count < minCount) {
            minCount = count;
            selectedManagerId = id;
          }
        });

        if (selectedManagerId) {
          finalManagerId = selectedManagerId;
          toast({ title: 'Atribuição Automática', description: `Visitante atribuído ao gestor com ${minCount} visitas ativas.` });
        }
      } catch (err) {
        console.error('Error in smart check-in:', err);
      }
    }

    if (editingVisitor) {
      // Update existing visitor
      const { error } = await supabase
        .from('visitors')
        .update({
          full_name: formData.full_name,
          email: formData.email || null,
          phone: formData.phone || null,
          document_type: formData.document_type,
          document_number: formData.document_number || null,
          company_name: formData.company_name || null,
          department_id: formData.department_id || null,
          manager_id: finalManagerId || null,
          notes: formData.notes || null,
          photo_url: finalPhotoUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingVisitor.id);

      if (error) {
        toast({ title: 'Erro', description: 'Não foi possível atualizar visitante', variant: 'destructive' });
      } else {
        toast({ title: 'Sucesso', description: 'Visitante atualizado' });
        setIsDialogOpen(false);
        resetForm();
        fetchVisitors();
      }
    } else {
      // Generate unique approval token for single-use approval link
      const approvalToken = crypto.randomUUID();
      
      const { data: newVisitorData, error } = await supabase.from('visitors').insert([{
        full_name: formData.full_name,
        email: formData.email || null,
        phone: formData.phone || null,
        document_type: formData.document_type,
        document_number: formData.document_number || null,
        company_name: formData.company_name || null,
        department_id: formData.department_id || null,
        manager_id: finalManagerId || null,
        notes: formData.notes || null,
        company_id: companyId,
        created_by: user?.id,
        status: 'pending',
        photo_url: finalPhotoUrl,
        approval_token: approvalToken
      }]).select().single();

      if (error) {
        toast({ title: 'Erro', description: 'Não foi possível adicionar visitante', variant: 'destructive' });
      } else {
        toast({ title: 'Sucesso', description: 'Visitante adicionado' });

        // Send Approval Request Notification if manager is assigned
        if (finalManagerId && companyData) {
          const manager = managers.find(m => m.id === finalManagerId);
          const department = departments.find(d => d.id === formData.department_id);
          // Use approval_token in the link instead of ID for unique, single-use links
          const approvalLink = `${window.location.origin}/approve-visitor/${newVisitorData.approval_token || approvalToken}`;

          sendAutomatedNotifications('approval_request', {
            visitor: {
              id: newVisitorData.id,
              full_name: formData.full_name,
              email: formData.email,
              phone: formData.phone,
              company_name: formData.company_name,
              notes: formData.notes
            },
            company: {
              id: companyData.id,
              name: companyData.name,
              email: companyData.email,
              phone: companyData.phone
            },
            manager: manager ? {
              name: manager.name,
              email: manager.email,
              phone: manager.phone
            } : undefined,
            departmentName: department?.name,
            approvalLink
          });
        }

        setIsDialogOpen(false);
        resetForm();
        fetchVisitors();
      }
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('visitors').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível remover visitante', variant: 'destructive' });
    } else {
      toast({ title: 'Visitante removido' });
      fetchVisitors();
    }
  };

  const handleCheckIn = async (id: string) => {
    await supabase.from('visitors').update({ status: 'checked_in', check_in_at: new Date().toISOString() }).eq('id', id);

    // Send automated notifications
    const visitor = visitors.find(v => v.id === id);
    if (visitor && companyData) {
      const manager = managers.find(m => m.id === visitor.manager_id);
      const department = departments.find(d => d.id === visitor.department_id);

      sendAutomatedNotifications('check_in', {
        visitor: {
          id: visitor.id,
          full_name: visitor.full_name,
          email: visitor.email,
          phone: visitor.phone,
          company_name: visitor.company_name,
          notes: visitor.notes
        },
        company: {
          id: companyData.id,
          name: companyData.name,
          email: companyData.email,
          phone: companyData.phone
        },
        manager: manager ? {
          name: manager.name,
          email: manager.email,
          phone: manager.phone
        } : undefined,
        departmentName: department?.name
      });
    }

    fetchVisitors();
    toast({ title: 'Check-in realizado!' });
  };

  const handleCheckOut = async (id: string) => {
    await supabase.from('visitors').update({ status: 'checked_out', check_out_at: new Date().toISOString() }).eq('id', id);

    // Send checkout and feedback notifications
    const visitor = visitors.find(v => v.id === id);
    if (visitor && companyData) {
      const feedbackLink = `${window.location.origin}/feedback/${id}`;

      console.log('Sending checkout notification for', visitor.full_name);
      await sendAutomatedNotifications('check_out', {
        visitor: {
          id: visitor.id,
          full_name: visitor.full_name,
          email: visitor.email,
          phone: visitor.phone,
          company_name: visitor.company_name
        },
        company: {
          id: companyData.id,
          name: companyData.name,
          email: companyData.email,
          phone: companyData.phone
        },
        feedbackLink
      });
    }

    await fetchVisitors();
    toast({ title: 'Check-out realizado!', description: 'Pedido de avaliação enviado.' });
  };

  const filteredManagers = formData.department_id
    ? managers.filter(m => m.department_id === formData.department_id)
    : managers;

  const handleManagerSelect = (managerId: string) => {
    if (managerId === 'auto') {
      setFormData({ ...formData, manager_id: managerId });
      return;
    }

    // Auto-select department if manager is chosen first
    const manager = managers.find(m => m.id === managerId);
    if (manager && manager.department_id) {
      setFormData({
        ...formData,
        manager_id: managerId,
        department_id: manager.department_id
      });
    } else {
      setFormData({ ...formData, manager_id: managerId });
    }
  };

  const filtered = visitors.filter(v =>
    v.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    v.email?.toLowerCase().includes(search.toLowerCase()) ||
    v.phone?.includes(search) ||
    v.qr_code?.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination Logic
  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginatedVisitors = filtered.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Visitantes</h1>
          <p className="text-muted-foreground">Gerir todos os visitantes</p>
        </div>
        <Button onClick={handleOpenNewVisitor}>
          <Plus className="mr-2 h-4 w-4" />Novo Visitante
        </Button>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingVisitor ? 'Editar Visitante' : 'Registar Novo Visitante'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2"><Users className="h-4 w-4" />Nome Completo *</Label>
                  <Input
                    value={formData.full_name}
                    onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="Nome do visitante"
                    required
                  />
                </div>
                <div>
                  <Label className="flex items-center gap-2"><Mail className="h-4 w-4" />Email</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@exemplo.com"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2"><Phone className="h-4 w-4" />Telefone</Label>
                  <Input
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+258 84 xxx xxxx"
                  />
                </div>
                <div>
                  <Label className="flex items-center gap-2"><Building2 className="h-4 w-4" />Empresa/Organização</Label>
                  <Input
                    value={formData.company_name}
                    onChange={e => setFormData({ ...formData, company_name: e.target.value })}
                    placeholder="Nome da empresa"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label><FileText className="h-4 w-4" />Tipo de Documento</Label>
                  <Select value={formData.document_type} onValueChange={v => setFormData({ ...formData, document_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BI">BI</SelectItem>
                      <SelectItem value="Passaporte">Passaporte</SelectItem>
                      <SelectItem value="DIRE">DIRE</SelectItem>
                      <SelectItem value="Outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Nº Documento</Label>
                  <Input
                    value={formData.document_number}
                    onChange={e => setFormData({ ...formData, document_number: e.target.value })}
                    placeholder="Número do documento"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2"><Camera className="h-4 w-4" />Carregar Documento</Label>
                  <div className="flex gap-2">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => e.target.files && setDocumentFile(e.target.files[0])}
                      className="cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {formData.photo_url && (
                <div className="bg-muted/50 p-4 rounded-lg border border-border/50">
                  <Label className="mb-2 block">Documento Arquivado</Label>
                  <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border">
                    <img
                      src={formData.photo_url}
                      alt="Documento"
                      className="object-contain w-full h-full bg-black/5"
                    />
                    <a
                      href={formData.photo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-2 right-2 bg-black/50 hover:bg-black/70 text-white text-xs px-2 py-1 rounded transition-colors"
                    >
                      Abrir Original
                    </a>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Departamento a Visitar</Label>
                  <Select value={formData.department_id} onValueChange={v => setFormData({ ...formData, department_id: v, manager_id: '' })}>
                    <SelectTrigger><SelectValue placeholder="Selecionar departamento..." /></SelectTrigger>
                    <SelectContent>
                      {departments.map(d => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Pessoa a Visitar</Label>
                  <Select value={formData.manager_id} onValueChange={handleManagerSelect}>
                    <SelectTrigger><SelectValue placeholder="Selecionar pessoa..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto" className="font-semibold text-primary">⚡ Automático (Menor Carga)</SelectItem>
                      {filteredManagers.map(m => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Motivo/Observações</Label>
                <Textarea
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Motivo da visita ou observações..."
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full" disabled={uploading}>
                {uploading ? 'A carregar foto...' : (editingVisitor ? 'Atualizar Visitante' : 'Registar Visitante')}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div >

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Pesquisar por nome, email, telefone ou código..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid gap-4">
        {loading ? [1, 2, 3].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />) : paginatedVisitors.length > 0 ? paginatedVisitors.map(v => (
          <Card key={v.id} className="border-border/50">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-primary font-medium">{v.full_name?.charAt(0)}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{v.full_name}</p>
                      {v.qr_code && (
                        <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          <QrCode className="h-3 w-3 inline mr-1" />
                          {v.qr_code}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {v.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{v.email}</span>}
                      {v.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{v.phone}</span>}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                      {v.departments?.name && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{v.departments.name}</span>}
                      {v.managers?.name && <span>→ {v.managers.name}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded-full ${v.status === 'checked_in' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : v.status === 'checked_out' ? 'bg-muted text-muted-foreground' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                    {v.status === 'checked_in' ? 'Ativo' : v.status === 'checked_out' ? 'Saiu' : 'Pendente'}
                  </span>

                  {/* View Details button */}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-primary"
                    onClick={() => setViewingVisitor(v)}
                    title="Ver Detalhes"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>

                  {/* View Document button (Old, kept for compatibility if needed, but Details is preferred) */}
                  {v.photo_url && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => setViewingDocument(v.photo_url)}
                      title="Ver Documento"
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  )}

                  {/* Edit button */}
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEditDialog(v)}>
                    <Edit className="h-4 w-4" />
                  </Button>

                  {/* Delete button */}
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleDelete(v.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>

                  {v.status !== 'checked_in' && v.status !== 'checked_out' && (
                    <Button size="sm" variant="outline" onClick={() => handleCheckIn(v.id)}>
                      <UserCheck className="mr-1 h-4 w-4" />Check-in
                    </Button>
                  )}
                  {v.status === 'checked_in' && (
                    <Button size="sm" variant="outline" onClick={() => handleCheckOut(v.id)}>
                      <UserX className="mr-1 h-4 w-4" />Check-out
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )) : (
          <Card className="border-border/50">
            <CardContent className="p-8 text-center text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Nenhum visitante encontrado</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Pagination */}
      {!loading && filtered.length > itemsPerPage && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
              />
            </PaginationItem>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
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
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      {/* Visitor Details Modal */}
      <Dialog open={!!viewingVisitor} onOpenChange={() => setViewingVisitor(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <UserCheck className="h-6 w-6 text-primary" />
              Detalhes do Visitante
            </DialogTitle>
          </DialogHeader>

          {viewingVisitor && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Personal Info */}
                <div className="space-y-4">
                  <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Informação Pessoal</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Nome:</span>
                        <span className="text-sm font-medium">{viewingVisitor.full_name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Email:</span>
                        <span className="text-sm font-medium">{viewingVisitor.email || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Telefone:</span>
                        <span className="text-sm font-medium">{viewingVisitor.phone || '-'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Identificação</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Tipo Doc:</span>
                        <span className="text-sm font-medium">{viewingVisitor.document_type || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Nº Documento:</span>
                        <span className="text-sm font-medium">{viewingVisitor.document_number || '-'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visit Details */}
                <div className="space-y-4">
                  <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Detalhes da Visita</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Estado:</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${viewingVisitor.status === 'checked_in' ? 'bg-green-100 text-green-700' :
                          viewingVisitor.status === 'checked_out' ? 'bg-gray-100 text-gray-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                          {viewingVisitor.status === 'checked_in' ? 'Ativo' :
                            viewingVisitor.status === 'checked_out' ? 'Saiu' :
                              'Pendente'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Departamento:</span>
                        <span className="text-sm font-medium">{viewingVisitor.departments?.name || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Gestor:</span>
                        <span className="text-sm font-medium">{viewingVisitor.managers?.name || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Empresa Origem:</span>
                        <span className="text-sm font-medium">{viewingVisitor.company_name || '-'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Registos de Tempo</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Criado em:</span>
                        <span className="text-sm font-medium">{new Date(viewingVisitor.created_at).toLocaleString('pt-PT')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Check-in:</span>
                        <span className="text-sm font-medium">{viewingVisitor.check_in_at ? new Date(viewingVisitor.check_in_at).toLocaleString('pt-PT') : '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Check-out:</span>
                        <span className="text-sm font-medium">{viewingVisitor.check_out_at ? new Date(viewingVisitor.check_out_at).toLocaleString('pt-PT') : '-'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Notes */}
              {viewingVisitor.notes && (
                <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Observações</h3>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{viewingVisitor.notes}</p>
                </div>
              )}

              {/* Document Preview */}
              {viewingVisitor.photo_url && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Documento de Identificação</h3>
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-black/5 group">
                    <img
                      src={viewingVisitor.photo_url}
                      alt="Documento"
                      className="object-contain w-full h-full"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => window.open(viewingVisitor.photo_url!, '_blank')}>
                        <Eye className="h-4 w-4 mr-2" /> Abrir Original
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => {
                        const link = document.createElement('a');
                        link.href = viewingVisitor.photo_url!;
                        link.download = `documento_${viewingVisitor.full_name.replace(/\s+/g, '_')}.jpg`;
                        link.click();
                      }}>
                        <Download className="h-4 w-4 mr-2" /> Baixar
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Legacy Document Preview Modal */}
      <Dialog open={!!viewingDocument} onOpenChange={() => setViewingDocument(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Documento de Identificação
            </DialogTitle>
          </DialogHeader>
          {viewingDocument && (
            <div className="space-y-4">
              <div className="relative w-full bg-black/5 rounded-lg overflow-hidden">
                <img
                  src={viewingDocument}
                  alt="Documento de Identificação"
                  className="w-full h-auto max-h-[70vh] object-contain"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = viewingDocument;
                    link.download = 'documento.jpg';
                    link.click();
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Baixar Documento
                </Button>
                <Button
                  variant="outline"
                  onClick={() => window.open(viewingDocument, '_blank')}
                >
                  Abrir em Nova Aba
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PlanUpgradeModal
        open={upgradeModalOpen}
        onOpenChange={setUpgradeModalOpen}
      />
    </div >
  );
}
