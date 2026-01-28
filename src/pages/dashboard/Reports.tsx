import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { BarChart3, Users, Building2, Calendar, Download, FileText, TrendingUp, UserCheck, Lock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { UpgradeModal } from '@/components/modals/UpgradeModal';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

export default function Reports() {
  const { t } = useTranslation();
  const [visitors, setVisitors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('week');
  const [selectedDept, setSelectedDept] = useState('all');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<any>(null);

  const { canUseReports, loading: planLoading } = usePlanLimits();

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.company_id) {
        const { data: company } = await supabase
          .from('companies')
          .select('*')
          .eq('id', profile.company_id)
          .maybeSingle();
        setCompanyInfo(company);
      }

      const [vRes, dRes, mRes] = await Promise.all([
        supabase.from('visitors').select('*, departments(name), managers(name)').order('created_at', { ascending: false }),
        supabase.from('departments').select('*'),
        supabase.from('managers').select('*')
      ]);
      if (!vRes.error) setVisitors(vRes.data || []);
      if (!dRes.error) setDepartments(dRes.data || []);
      if (!mRes.error) setManagers(mRes.data || []);
      setLoading(false);
    }
    fetchData();
  }, []);

  // Show upgrade modal if plan doesn't include reports
  useEffect(() => {
    if (!planLoading && !canUseReports) {
      setShowUpgradeModal(true);
    }
  }, [planLoading, canUseReports]);

  const filterByDate = (data: any[]) => {
    const now = new Date();
    const ranges: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
    const days = ranges[dateRange] || 7;
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return data.filter(v => new Date(v.created_at) >= cutoff);
  };

  const filterByDept = (data: any[]) => {
    if (selectedDept === 'all') return data;
    return data.filter(v => v.department_id === selectedDept);
  };

  const filteredVisitors = filterByDept(filterByDate(visitors));

  const ratingVisitors = filteredVisitors.filter(v => v.rating > 0);
  const totalRating = filteredVisitors.reduce((acc, v) => acc + (v.rating || 0), 0);
  const avgRating = ratingVisitors.length > 0 ? totalRating / ratingVisitors.length : 0;

  const stats = {
    total: filteredVisitors.length,
    checkedIn: filteredVisitors.filter(v => v.status === 'checked_in').length,
    checkedOut: filteredVisitors.filter(v => v.status === 'checked_out').length,
    pending: filteredVisitors.filter(v => v.status === 'pending').length,
    avgRating: isNaN(avgRating) || !isFinite(avgRating) ? 0 : avgRating,
    ratingCount: ratingVisitors.length
  };

  const deptStats = departments.map(d => {
    const deptVisitors = filteredVisitors.filter(v => v.department_id === d.id);
    const evaluations = deptVisitors.filter(v => v.rating > 0);
    const totalRating = evaluations.reduce((acc, v) => acc + (v.rating || 0), 0);
    const avgRating = evaluations.length > 0 ? totalRating / evaluations.length : 0;

    return {
      ...d,
      count: deptVisitors.length,
      evalCount: evaluations.length,
      avgRating: isNaN(avgRating) || !isFinite(avgRating) ? 0 : avgRating
    };
  }).sort((a, b) => b.evalCount - a.evalCount);

  const managerStats = managers.map(m => {
    const mgrVisitors = filteredVisitors.filter(v => v.manager_id === m.id);
    const evaluations = mgrVisitors.filter(v => v.rating > 0);
    const totalRating = evaluations.reduce((acc, v) => acc + (v.rating || 0), 0);
    const avgRating = evaluations.length > 0 ? totalRating / evaluations.length : 0;

    return {
      ...m,
      count: mgrVisitors.length,
      evalCount: evaluations.length,
      avgRating: isNaN(avgRating) || !isFinite(avgRating) ? 0 : avgRating
    };
  }).sort((a, b) => b.evalCount - a.evalCount);


  const exportPDF = async () => {
    if (!canUseReports) {
      setShowUpgradeModal(true);
      return;
    }

    toast.info(t('reports.generatingPDF'));

    try {
      // Prepare data for the report template
      const dateRangeText = dateRange === 'day' ? t('common.today') : dateRange === 'week' ? t('dashboard.thisWeek') : dateRange === 'month' ? t('dashboard.thisMonth') : t('dashboard.thisYear');
      const generatedAt = new Date().toLocaleString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT');

      // Format visitors data for template
      const formatDuration = (checkIn: string | null, checkOut: string | null, status: string) => {
        if (!checkIn) return '-';
        const start = new Date(checkIn);
        const end = checkOut ? new Date(checkOut) : (status === 'checked_in' ? new Date() : null);
        if (!end) return '-';
        const diffMs = end.getTime() - start.getTime();
        const diffMins = Math.round(diffMs / 60000);
        const hours = Math.floor(diffMins / 60);
        const minutes = diffMins % 60;
        if (hours > 0) return `${hours}h ${minutes}m`;
        return `${minutes}m`;
      };

      const visitorsData = filteredVisitors.slice(0, 25).map(v => ({
        full_name: v.full_name || '-',
        department: v.departments?.name || '-',
        manager: v.managers?.name || '-',
        status: v.status,
        date: new Date(v.created_at).toLocaleDateString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT'),
        check_in_at: v.check_in_at ? new Date(v.check_in_at).toLocaleTimeString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT', { hour: '2-digit', minute: '2-digit' }) : '-',
        check_out_at: v.check_out_at ? new Date(v.check_out_at).toLocaleTimeString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT', { hour: '2-digit', minute: '2-digit' }) : '-',
        duration: formatDuration(v.check_in_at, v.check_out_at, v.status)
      }));

      // Format department stats for template
      const deptStatsData = deptStats.map(d => ({
        name: d.name || '-',
        avgRating: (typeof d.avgRating === 'number' && !isNaN(d.avgRating)) ? d.avgRating : 0,
        evalCount: (typeof d.evalCount === 'number' && !isNaN(d.evalCount)) ? d.evalCount : 0
      }));

      // Format manager stats for template
      const managerStatsData = managerStats.map(m => ({
        name: m.name || '-',
        avgRating: (typeof m.avgRating === 'number' && !isNaN(m.avgRating)) ? m.avgRating : 0,
        evalCount: (typeof m.evalCount === 'number' && !isNaN(m.evalCount)) ? m.evalCount : 0
      }));

      // Call generate-pdf function with report template using fetch directly to capture full error details
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(`${supabaseUrl}/functions/v1/generate-pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || supabaseAnonKey}`,
          'apikey': supabaseAnonKey
        },
        body: JSON.stringify({
          type: 'report',
          data: {
            title: t('reports.title'),
            period: dateRangeText,
            generatedAt: generatedAt,
            companyName: companyInfo?.name || '',
            companyAddress: companyInfo?.address || '',
            stats: {
              total: (typeof stats.total === 'number' && !isNaN(stats.total)) ? stats.total : 0,
              checkedIn: (typeof stats.checkedIn === 'number' && !isNaN(stats.checkedIn)) ? stats.checkedIn : 0,
              checkedOut: (typeof stats.checkedOut === 'number' && !isNaN(stats.checkedOut)) ? stats.checkedOut : 0,
              avgRating: (typeof stats.avgRating === 'number' && !isNaN(stats.avgRating) && isFinite(stats.avgRating)) ? stats.avgRating : 0,
              ratingCount: (typeof stats.ratingCount === 'number' && !isNaN(stats.ratingCount)) ? stats.ratingCount : 0
            },
            visitors: visitorsData,
            deptStats: deptStatsData,
            managerStats: managerStatsData,
            logoUrl: companyInfo?.logo_url || 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/logo-docs.png',
            website: companyInfo?.website || '',
            qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${window.location.origin}/dashboard/reports`)}`
          },
          filename: `relatorio-visitantes-${new Date().toISOString().split('T')[0]}.pdf`
        })
      });

      const responseText = await response.text();
      console.log('Response status:', response.status);
      console.log('Response text (first 1000 chars):', responseText.substring(0, 1000));

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse response as JSON:', parseError);
        console.error('Raw response:', responseText);
        throw new Error(`Servidor retornou resposta inválida: ${responseText.substring(0, 200)}`);
      }

      if (!response.ok) {
        const errorMessage = data?.error || data?.message || `Erro ${response.status}: ${response.statusText}`;
        console.error('Error from generate-pdf:', {
          status: response.status,
          statusText: response.statusText,
          data: data,
          error: errorMessage
        });
        toast.error(`Erro: ${errorMessage}`);
        throw new Error(errorMessage);
      }

      if (data?.success === false) {
        // Check if HTML fallback is available
        if (data?.fallback_html || data?.html_available) {
          console.log('PDF generation failed, but HTML is available. Opening HTML in new window with print dialog.');
          
          // Open HTML in new window and trigger print dialog
          const newWindow = window.open('', '_blank');
          if (newWindow) {
            newWindow.document.write(data.fallback_html || data.html || '');
            newWindow.document.close();
            newWindow.focus();
            // Trigger print dialog automatically
            setTimeout(() => {
              newWindow.print();
            }, 500);
            
            toast({
              title: 'Aviso',
              description: 'Não foi possível gerar PDF. Abrindo relatório em HTML. Use o diálogo de impressão para salvar como PDF.',
              variant: 'default'
            });
          } else {
            // Fallback if popup is blocked: download HTML
            const htmlBlob = new Blob([data.fallback_html || data.html || ''], { type: 'text/html' });
            const htmlUrl = window.URL.createObjectURL(htmlBlob);
            const a = document.createElement('a');
            a.href = htmlUrl;
            a.download = (data.filename || `relatorio-visitantes`).replace('.pdf', '.html');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(htmlUrl);
            
            toast({
              title: 'Popup bloqueado',
              description: 'O navegador bloqueou o popup. O relatório HTML foi baixado. Abra o arquivo e imprima para PDF (Ctrl+P).',
              variant: 'destructive'
            });
          }
          return;
        }
        
        const errorMessage = data.error || 'Falha ao gerar PDF';
        console.error('PDF generation failed:', data);
        toast.error(`Erro: ${errorMessage}`);
        throw new Error(errorMessage);
      }

      if (data?.pdf) {
        // Convert base64 to blob and download
        const byteCharacters = atob(data.pdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = data.filename || `relatorio-visitantes-${new Date().toISOString().split('T')[0]}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success(t('common.success'));
      } else {
        console.error('No PDF data returned:', data);
        toast.error('Erro: Nenhum PDF foi retornado. Verifique os logs do servidor.');
        throw new Error('PDF generation returned no data');
      }
    } catch (error: any) {
      console.error('Error generating PDF:', error);
      const errorMessage = error?.message || error?.error || 'Erro desconhecido ao gerar PDF';
      toast.error(`Erro ao gerar PDF: ${errorMessage}`);
    }
  };

  // If plan doesn't include reports, show blocked state
  if (!planLoading && !canUseReports) {
    return (
      <>
        <UpgradeModal
          open={showUpgradeModal}
          onOpenChange={setShowUpgradeModal}
          type="feature"
          feature={t('reports.title')}
        />
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <div className="h-16 w-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">{t('settings.upgrade')}</h2>
            <p className="text-muted-foreground max-w-md mx-auto mb-6">
              {t('settings.upgradeDescription')}
            </p>
            <Button onClick={() => setShowUpgradeModal(true)}>
              {t('settings.upgrade')}
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <UpgradeModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        type="feature"
        feature={t('reports.title')}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('reports.title')}</h1>
          <p className="text-muted-foreground">{t('reports.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportPDF}>
            <FileText className="mr-2 h-4 w-4" />{t('reports.exportPDF')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-border/50">
        <CardContent className="p-4 flex flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="day">{t('common.today')}</SelectItem>
                <SelectItem value="week">{t('dashboard.thisWeek')}</SelectItem>
                <SelectItem value="month">{t('dashboard.thisMonth')}</SelectItem>
                <SelectItem value="year">{t('dashboard.thisYear')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedDept} onValueChange={setSelectedDept}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('visitors.filters.all')}</SelectItem>
                {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('reports.totalVisitors')}</p>
                <p className="text-3xl font-bold">{loading ? '-' : stats.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10 text-primary"><Users className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('reports.active')}</p>
                <p className="text-3xl font-bold text-accent">{loading ? '-' : stats.checkedIn}</p>
              </div>
              <div className="p-3 rounded-xl bg-accent/10 text-accent"><UserCheck className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('reports.finished')}</p>
                <p className="text-3xl font-bold">{loading ? '-' : stats.checkedOut}</p>
              </div>
              <div className="p-3 rounded-xl bg-muted text-muted-foreground"><TrendingUp className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('reports.pending')}</p>
                <p className="text-3xl font-bold text-warning">{loading ? '-' : stats.pending}</p>
              </div>
              <div className="p-3 rounded-xl bg-warning/10 text-warning"><BarChart3 className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Satisfaction Card */}
      <Card className="border-border/50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('reports.satisfaction')}</p>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold text-yellow-600">{(stats.avgRating || 0).toFixed(1)}</p>
                <span className="text-sm text-muted-foreground">/ 5.0</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{stats.ratingCount} {t('reports.reviews')}</p>
            </div>
            <div className="p-3 rounded-xl bg-yellow-100 dark:bg-yellow-900/20 text-yellow-600">
              <TrendingUp className="h-6 w-6" />
            </div>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-yellow-500 rounded-full" style={{ width: `${((stats.avgRating || 0) / 5) * 100}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* Recent Feedback */}
      {filteredVisitors.filter(v => v.feedback).length > 0 && (
        <Card className="border-border/50">
          <CardHeader><CardTitle>{t('reports.recentFeedback')}</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredVisitors.filter(v => v.feedback).slice(0, 3).map(v => (
                <div key={v.id} className="p-3 bg-muted/30 rounded-lg border border-border/50">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-medium text-sm">{v.full_name}</span>
                    <div className="flex text-yellow-500 text-xs">
                      {[...Array(v.rating || 0)].map((_, i) => <span key={i}>★</span>)}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground italic">"{v.feedback}"</p>
                  <p className="text-xs text-muted-foreground mt-2 text-right">{new Date(v.feedback_at || v.updated_at).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* By Department */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" />{t('reports.departmentRanking')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-10 bg-muted animate-pulse rounded" />) : deptStats.length > 0 ? deptStats.map((d, i) => (
              <div key={d.id} className="flex items-center gap-4">
                <span className="text-sm font-bold w-6 text-center text-muted-foreground">{i + 1}º</span>
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{d.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-yellow-600 font-bold flex items-center gap-1">★ {d.avgRating.toFixed(1)}</span>
                      <span className="text-muted-foreground text-xs">({d.evalCount} av.)</span>
                    </div>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${(d.evalCount / (stats.ratingCount || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            )) : <p className="text-center text-muted-foreground py-4">{t('reports.noData')}</p>}
          </CardContent>
        </Card>

        {/* By Manager */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" />{t('reports.managerRanking')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-10 bg-muted animate-pulse rounded" />) : managerStats.length > 0 ? managerStats.map((m, i) => (
              <div key={m.id} className="flex items-center gap-4">
                <span className="text-sm font-bold w-6 text-center text-muted-foreground">{i + 1}º</span>
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{m.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-yellow-600 font-bold flex items-center gap-1">★ {m.avgRating.toFixed(1)}</span>
                      <span className="text-muted-foreground text-xs">({m.evalCount} av.)</span>
                    </div>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${(m.evalCount / (stats.ratingCount || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            )) : <p className="text-center text-muted-foreground py-4">{t('reports.noData')}</p>}
          </CardContent>
        </Card>
      </div>

      {/* Recent Visitors Table */}
      <Card className="border-border/50">
        <CardHeader><CardTitle>{t('reports.recentVisitors')}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2">{t('visitors.table.name')}</th>
                  <th className="text-left py-3 px-2 hidden md:table-cell">{t('visitors.table.department')}</th>
                  <th className="text-left py-3 px-2 hidden lg:table-cell">{t('visitors.form.manager')}</th>
                  <th className="text-left py-3 px-2">{t('visitors.table.status')}</th>
                  <th className="text-left py-3 px-2">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">{t('common.loading')}</td></tr>
                ) : filteredVisitors.slice(0, 10).map(v => (
                  <tr key={v.id} className="border-b border-border/50">
                    <td className="py-3 px-2 font-medium">{v.full_name}</td>
                    <td className="py-3 px-2 hidden md:table-cell text-muted-foreground">{v.departments?.name || '-'}</td>
                    <td className="py-3 px-2 hidden lg:table-cell text-muted-foreground">{v.managers?.name || '-'}</td>
                    <td className="py-3 px-2">
                      <span className={`text-xs px-2 py-1 rounded-full ${v.status === 'checked_in' ? 'bg-accent/10 text-accent' : v.status === 'checked_out' ? 'bg-muted text-muted-foreground' : 'bg-warning/10 text-warning'}`}>
                        {v.status === 'checked_in' ? t('visitors.status.active') : v.status === 'checked_out' ? t('visitors.status.finished') : t('visitors.status.pending')}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-muted-foreground">{new Date(v.created_at).toLocaleDateString(t('currency.locale') === 'en-US' ? 'en-US' : 'pt-PT')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
