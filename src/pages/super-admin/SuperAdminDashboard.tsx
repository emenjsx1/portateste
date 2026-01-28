import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Building2,
  TrendingUp,
  Users,
  UserCheck,
  DollarSign,
  ArrowUpRight,
  Calendar,
  Filter
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DateRangeFilter, DateRange } from '@/components/DateRangeFilter';
import { startOfDay, endOfDay, isWithinInterval } from 'date-fns';

interface Stats {
  totalCompanies: number;
  activeCompanies: number;
  totalVisitors: number;
  activeVisitors: number;
  monthlyRevenue: number;
  totalRevenue: number;
  filteredVisitors: number;
  filteredRevenue: number;
  revenueToday: number;
}

interface TopCompany {
  id: string;
  name: string;
  visitors: number;
  revenue: number;
  isSuperAdmin?: boolean;
}

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({
    totalCompanies: 0,
    activeCompanies: 0,
    totalVisitors: 0,
    activeVisitors: 0,
    monthlyRevenue: 0,
    totalRevenue: 0,
    filteredVisitors: 0,
    filteredRevenue: 0,
    revenueToday: 0
  });
  const [topCompanies, setTopCompanies] = useState<TopCompany[]>([]);
  const [recentCompanies, setRecentCompanies] = useState<any[]>([]);
  const [profile, setProfile] = useState<{ full_name?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [allVisitors, setAllVisitors] = useState<any[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      // Use an untyped client for complex nested selects to avoid TS compiler stack overflows
      const sb = supabase as any;

      // Fetch profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle();
      setProfile(profileData);

      // Fetch companies with stats using the new RPC
      const { data: companiesWithStats, error: companiesError } = await sb.rpc('get_super_admin_companies');

      if (companiesError) {
        console.error('Error fetching companies stats:', companiesError);
      }

      const safeCompanies = companiesWithStats || [];
      const totalCompanies = safeCompanies.length;

      // Calculate active companies (those with active plans)
      const activeCompanies = safeCompanies.filter((c: any) => c.plan_status === 'active').length;

      // Fetch aggregated data for visitors and payments
      // We still need total visitors count from the table directly for accuracy across time
      const { count: visitorsCount } = await supabase
        .from('visitors')
        .select('*', { count: 'exact' });

      const { count: activeVisitorsCount } = await supabase
        .from('visitors')
        .select('*', { count: 'exact' })
        .eq('status', 'checked_in');

      // Get companies with super admins to exclude from revenue calculations
      const { data: companiesWithSuperAdmins } = await supabase.rpc('get_companies_with_super_admins');
      const superAdminCompanyIds = new Set<string>((companiesWithSuperAdmins || []).map((item: any) => item.company_id));

      // Calculate monthly revenue from active plans - EXCLUDE super admin companies
      const monthlyRevenue = safeCompanies.reduce((acc: number, c: any) => {
        // Skip if company has super admin
        if (superAdminCompanyIds.has(c.id)) return acc;
        return acc + (c.plan_status === 'active' ? (c.plan_price || 0) : 0);
      }, 0);

      // Fetch approved payment requests for total revenue history
      const { data: approvedPayments } = await supabase
        .from('payment_requests')
        .select('*')
        .eq('status', 'approved');

      // Fetch paid invoices for total revenue history
      const { data: paidInvoices } = await sb
        .from('invoices')
        .select('*')
        .eq('status', 'paid');

      // Filter out payments from companies with super admins
      const allMergedPayments = [
        ...(approvedPayments || []).filter((p: any) => !superAdminCompanyIds.has(p.company_id)).map((p: any) => ({ ...p, type: 'manual' })),
        ...(paidInvoices || []).filter((i: any) => !superAdminCompanyIds.has(i.company_id)).map((i: any) => ({ ...i, type: 'automated' }))
      ];

      setAllPayments(allMergedPayments);

      const totalRevenue = allMergedPayments.reduce((acc: number, p: any) => acc + Number(p.amount), 0) || 0;

      const now = new Date();
      const startOfToday = startOfDay(now);
      const endOfToday = endOfDay(now);

      const revenueToday = allMergedPayments
        .filter((p: any) => {
          const createdAt = new Date(p.created_at);
          return isWithinInterval(createdAt, { start: startOfToday, end: endOfToday });
        })
        .reduce((acc: number, p: any) => acc + Number(p.amount), 0);

      setStats({
        totalCompanies: totalCompanies || 0,
        activeCompanies: activeCompanies || 0,
        totalVisitors: visitorsCount || 0,
        activeVisitors: activeVisitorsCount || 0,
        monthlyRevenue,
        totalRevenue,
        filteredVisitors: visitorsCount || 0,
        filteredRevenue: totalRevenue,
        revenueToday: revenueToday,
      });

      // Prepare top companies list - mark super admin companies as unlimited
      const formattedTopCompanies = safeCompanies
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          visitors: parseInt(c.visitors_count || '0'),
          revenue: superAdminCompanyIds.has(c.id) ? -1 : (c.plan_price || 0), // -1 means unlimited
          isSuperAdmin: superAdminCompanyIds.has(c.id),
        }))
        .sort((a: any, b: any) => b.visitors - a.visitors);

      setTopCompanies(formattedTopCompanies);
      setRecentCompanies(safeCompanies.slice(0, 5));
      setLoading(false);
    };

    fetchData();
  }, [user]);

  // Calculate filtered stats when date range changes
  useEffect(() => {
    if (!dateRange.from && !dateRange.to) {
      setStats(prev => ({
        ...prev,
        filteredVisitors: prev.totalVisitors,
        filteredRevenue: prev.totalRevenue
      }));
      return;
    }

    const from = dateRange.from ? startOfDay(dateRange.from) : new Date(0);
    const to = dateRange.to ? endOfDay(dateRange.to) : new Date();

    const filteredVisitors = allVisitors.filter(v => {
      const createdAt = new Date(v.created_at);
      return isWithinInterval(createdAt, { start: from, end: to });
    });

    const filteredPayments = allPayments.filter(p => {
      const createdAt = new Date(p.created_at);
      return isWithinInterval(createdAt, { start: from, end: to });
    });

    const filteredRevenue = filteredPayments.reduce((acc, p) => acc + Number(p.amount), 0);

    setStats(prev => ({
      ...prev,
      filteredVisitors: filteredVisitors.length,
      filteredRevenue
    }));
  }, [dateRange, allVisitors, allPayments]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
  };

  const currentDate = new Date().toLocaleDateString('pt-PT', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {getGreeting()}, {profile?.full_name || 'Super Admin'}
          </h1>
          <p className="text-muted-foreground">Visão geral do sistema PortaControl</p>
        </div>
      </div>

      {/* Date Filter */}
      <Card className="border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Filter className="h-4 w-4" />
              <span>Filtrar por período:</span>
            </div>
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            {(dateRange.from || dateRange.to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDateRange({ from: undefined, to: undefined })}
                className="text-muted-foreground"
              >
                Limpar filtro
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-info">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total de Empresas</p>
                <p className="text-2xl font-bold">{stats.totalCompanies}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-info/10 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-info" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Empresas Ativas</p>
                <p className="text-2xl font-bold">{stats.activeCompanies}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-success/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-primary">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  {dateRange.from || dateRange.to ? 'Visitantes (Filtrado)' : 'Total de Visitantes'}
                </p>
                <p className="text-2xl font-bold">
                  {dateRange.from || dateRange.to ? stats.filteredVisitors.toLocaleString() : stats.totalVisitors.toLocaleString()}
                </p>
                {(dateRange.from || dateRange.to) && (
                  <p className="text-xs text-muted-foreground">Total: {stats.totalVisitors.toLocaleString()}</p>
                )}
              </div>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-accent">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Visitantes Ativos</p>
                <p className="text-2xl font-bold">{stats.activeVisitors}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-accent/10 flex items-center justify-center">
                <UserCheck className="h-6 w-6 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-destructive">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Receita Mensal</p>
                <p className="text-2xl font-bold">{stats.monthlyRevenue.toLocaleString()} MT</p>
                <p className="text-xs text-muted-foreground">Planos ativos</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Vendas Hoje</p>
                <p className="text-2xl font-bold">{stats.revenueToday.toLocaleString()} MT</p>
                <p className="text-xs text-muted-foreground">{currentDate}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-success/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top companies */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Empresas por Visitantes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {topCompanies.length > 0 ? topCompanies.map((company, index) => (
              <div key={company.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${index === 0 ? 'bg-warning text-warning-foreground' :
                    index === 1 ? 'bg-muted text-muted-foreground' : 'bg-muted text-muted-foreground'
                    }`}>
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-medium">{company.name}</p>
                    <p className="text-sm text-muted-foreground">{company.visitors.toLocaleString()} visitantes</p>
                  </div>
                </div>
                <span className="font-semibold">
                  {company.isSuperAdmin ? 'Ilimitado' : `${company.revenue.toLocaleString()} MT`}
                </span>
              </div>
            )) : (
              <p className="text-center text-muted-foreground py-4">Nenhuma empresa encontrada</p>
            )}
          </CardContent>
        </Card>

        {/* Recent companies */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Empresas Recentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentCompanies.length > 0 ? recentCompanies.map((company) => (
              <div key={company.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                    <Building2 className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">{company.name}</p>
                    <p className="text-sm text-muted-foreground">{company.city || 'Moçambique'}</p>
                  </div>
                </div>
                <span className="px-2 py-1 text-xs font-medium rounded-full bg-success/10 text-success">
                  Ativa
                </span>
              </div>
            )) : (
              <p className="text-center text-muted-foreground py-4">Nenhuma empresa encontrada</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Ações Rápidas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Button
              variant="outline"
              className="h-auto py-4 flex-col gap-2"
              onClick={() => navigate('/super-admin/companies')}
            >
              <Building2 className="h-5 w-5" />
              <span>Gerir Empresas</span>
            </Button>
            <Button
              variant="outline"
              className="h-auto py-4 flex-col gap-2"
              onClick={() => navigate('/super-admin/users')}
            >
              <Users className="h-5 w-5" />
              <span>Gerir Utilizadores</span>
            </Button>
            <Button
              variant="outline"
              className="h-auto py-4 flex-col gap-2"
              onClick={() => navigate('/super-admin/plans')}
            >
              <DollarSign className="h-5 w-5" />
              <span>Gerir Planos</span>
            </Button>
            <Button
              variant="outline"
              className="h-auto py-4 flex-col gap-2"
              onClick={() => navigate('/super-admin/reports')}
            >
              <TrendingUp className="h-5 w-5" />
              <span>Ver Relatórios</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
