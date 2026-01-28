import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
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
  Building2,
  Users,
  Eye,
  LogIn,
  Edit,
  Trash2,
  Filter
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { CompanyDetailsModal } from '@/components/modals/CompanyDetailsModal';
import { EditCompanyModal } from '@/components/modals/EditCompanyModal';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';

interface Company {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  cnpj: string | null;
  created_at: string;
  plan?: {
    name: string;
    price: number;
  };
  usersCount: number;
  visitorsCount: number;
}

export default function SuperAdminCompanies() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);

    try {
      // Use the new RPC function that returns enriched company data
      const { data: companiesData, error } = await supabase
        .rpc('get_super_admin_companies' as any);

      if (error) throw error;

      // Map RPC result to the interface expected by the component
      const formattedCompanies: Company[] = (companiesData || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.city,
        address: c.address,
        website: c.website,
        cnpj: c.cnpj,
        created_at: c.created_at,
        plan: c.plan_name ? {
          name: c.plan_name,
          price: c.plan_price || 0
        } : undefined,
        usersCount: parseInt(c.users_count || '0'),
        visitorsCount: parseInt(c.visitors_count || '0')
      }));

      setCompanies(formattedCompanies);
    } catch (error) {
      console.error('Error fetching companies:', error);
      toast({ title: 'Erro ao carregar empresas', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const deleteCompany = async (id: string) => {
    if (!confirm('Tem certeza que deseja eliminar esta empresa? Esta ação não pode ser desfeita.')) return;

    const { data, error } = await supabase.from('companies').delete().eq('id', id).select();
    if (error) {
      toast({ title: 'Erro ao eliminar empresa', variant: 'destructive' });
    } else if (!data || data.length === 0) {
      toast({ title: 'Erro ao eliminar empresa', description: 'A empresa não foi eliminada. Verifique as permissões.', variant: 'destructive' });
    } else {
      toast({ title: 'Empresa eliminada com sucesso' });
      fetchCompanies();
    }
  };

  const handleEdit = (company: Company) => {
    setSelectedCompany(company);
    setDetailsOpen(false);
    setEditOpen(true);
  };

  const handleLoginAs = async (company: Company) => {
    // Store the company context for "login as" functionality
    sessionStorage.setItem('superAdminLoginAs', JSON.stringify({
      companyId: company.id,
      companyName: company.name,
      returnTo: '/super-admin/companies'
    }));
    toast({ title: `A aceder como ${company.name}...` });
    navigate('/dashboard');
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(search.toLowerCase()) ||
    company.email?.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination Logic
  const totalPages = Math.ceil(filteredCompanies.length / itemsPerPage);
  const paginatedCompanies = filteredCompanies.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Gestão de Empresas</h1>
        <p className="text-muted-foreground">Gerir e administrar empresas existentes no sistema</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Procurar por nome ou subdomínio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Todos os Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Status</SelectItem>
              <SelectItem value="active">Ativa</SelectItem>
              <SelectItem value="inactive">Inativa</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-primary">EMPRESA</TableHead>
                <TableHead className="text-primary">PLANO</TableHead>
                <TableHead className="text-primary">STATUS</TableHead>
                <TableHead className="text-primary">ESTATÍSTICAS</TableHead>
                <TableHead className="text-primary">CRIADA EM</TableHead>
                <TableHead className="text-primary">AÇÕES</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedCompanies.map((company) => (
                <TableRow key={company.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{company.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {company.website || `${company.name.toLowerCase().replace(/\s+/g, '')}.portacontrol.com`}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{company.plan?.name || 'Grátis'}</p>
                      <p className="text-sm text-muted-foreground">
                        {company.plan?.price?.toLocaleString() || 0} MT/mês
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="default" className="bg-success text-success-foreground">
                      Ativa
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-sm">
                        <Users className="h-3 w-3" />
                        <span>{company.usersCount} utilizadores</span>
                      </div>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span>{company.visitorsCount} visitantes</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {format(new Date(company.created_at), 'dd/MM/yyyy')}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Ver detalhes"
                        onClick={() => {
                          setSelectedCompany(company);
                          setDetailsOpen(true);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Entrar como"
                        onClick={() => handleLoginAs(company)}
                      >
                        <LogIn className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Editar"
                        onClick={() => handleEdit(company)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Eliminar"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteCompany(company.id)}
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

      {/* Pagination */}
      {!loading && filteredCompanies.length > itemsPerPage && (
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

      <CompanyDetailsModal
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        company={selectedCompany}
        onEdit={handleEdit}
        onLoginAs={handleLoginAs}
      />

      <EditCompanyModal
        open={editOpen}
        onOpenChange={setEditOpen}
        company={selectedCompany}
        onSave={fetchCompanies}
      />
    </div>
  );
}
