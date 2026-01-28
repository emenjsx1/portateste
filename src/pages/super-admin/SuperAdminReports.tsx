import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import {
  BarChart3, Users, Building2, Calendar, Download, FileText,
  TrendingUp, UserCheck, MessageSquare, Mail
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

export default function SuperAdminReports() {
  const { toast } = useToast();
  const [visitors, setVisitors] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [messageLogs, setMessageLogs] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('week');
  const [selectedCompany, setSelectedCompany] = useState('all');

  useEffect(() => {
    async function fetchData() {
      const [vRes, cRes, mRes, pRes, iRes, superAdminRes] = await Promise.all([
        supabase.from('visitors').select('*, companies(name), departments(name), managers(name)').order('created_at', { ascending: false }),
        supabase.from('companies').select('*'),
        supabase.from('message_logs').select('*, companies(name)').order('created_at', { ascending: false }).limit(100),
        supabase.from('payment_requests').select('*').eq('status', 'approved'),
        supabase.from('invoices').select('*').eq('status', 'paid'),
        // Get companies with super admins to exclude from revenue
        supabase.rpc('get_companies_with_super_admins')
      ]);
      if (!vRes.error) setVisitors(vRes.data || []);
      if (!cRes.error) setCompanies(cRes.data || []);
      if (!mRes.error) setMessageLogs(mRes.data || []);
      
      // Get company IDs that have super admins
      const companiesWithSuperAdmins = new Set<string>();
      if (!superAdminRes.error && superAdminRes.data) {
        superAdminRes.data.forEach((item: any) => {
          companiesWithSuperAdmins.add(item.company_id);
        });
      }
      
      // Filter out payments from companies with super admins
      const mergedPayments = [
        ...(pRes.data || []).filter((p: any) => !companiesWithSuperAdmins.has(p.company_id)).map(p => ({ ...p, type: 'manual' })),
        ...(iRes.data || []).filter((i: any) => !companiesWithSuperAdmins.has(i.company_id)).map(i => ({ ...i, type: 'automated' }))
      ];
      setPaymentRequests(mergedPayments);
      setLoading(false);
    }
    fetchData();
  }, []);

  const filterByDate = (data: any[]) => {
    const now = new Date();
    const ranges: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
    const days = ranges[dateRange] || 7;
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return data.filter(v => new Date(v.created_at) >= cutoff);
  };

  const filterByCompany = (data: any[]) => {
    if (selectedCompany === 'all') return data;
    return data.filter(v => v.company_id === selectedCompany);
  };

  const filteredVisitors = filterByCompany(filterByDate(visitors));
  const filteredMessages = filterByCompany(filterByDate(messageLogs));
  const filteredPayments = filterByCompany(filterByDate(paymentRequests));

  // Revenue Calculation
  const totalRevenue = filteredPayments.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const stats = {
    total: filteredVisitors.length,
    checkedIn: filteredVisitors.filter(v => v.status === 'checked_in').length,
    checkedOut: filteredVisitors.filter(v => v.status === 'checked_out').length,
    pending: filteredVisitors.filter(v => v.status === 'pending').length,
    totalMessages: filteredMessages.length,
    whatsappMessages: filteredMessages.filter(m => m.channel === 'whatsapp').length,
    emailMessages: filteredMessages.filter(m => m.channel === 'email').length,
    totalRevenue: totalRevenue
  };

  const companyStats = companies.map(c => ({
    ...c,
    visitorCount: filteredVisitors.filter(v => v.company_id === c.id).length,
    messageCount: filteredMessages.filter(m => m.company_id === c.id).length
  })).sort((a, b) => b.visitorCount - a.visitorCount);

  const exportPDF = async () => {
    toast({ title: 'A gerar PDF...' });

    try {
      const dateRangeText = dateRange === 'day' ? 'Hoje' : dateRange === 'week' ? 'Esta Semana' : dateRange === 'month' ? 'Este Mês' : 'Este Ano';
      const generatedAt = new Date().toLocaleString('pt-PT');

      // Format visitors data
      const visitorsData = filteredVisitors.slice(0, 50).map(v => ({
        full_name: v.full_name || '-',
        company: v.companies?.name || '-',
        department: v.departments?.name || '-',
        status: v.status === 'checked_in' ? 'Ativo' : v.status === 'checked_out' ? 'Saiu' : 'Pendente',
        date: format(new Date(v.created_at), 'dd/MM/yyyy')
      }));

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
            title: 'Relatório Global - PortaControl',
            period: dateRangeText,
            generatedAt: generatedAt,
            companyName: selectedCompany === 'all' ? 'Todas as Empresas' : companies.find(c => c.id === selectedCompany)?.name || '',
            companyAddress: '',
            stats: {
              total: stats.total,
              checkedIn: stats.checkedIn,
              checkedOut: stats.checkedOut,
              avgRating: 0,
              ratingCount: 0
            },
            visitors: visitorsData,
            deptStats: [],
            managerStats: [],
            logoUrl: 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/logo-docs.png',
            website: '',
            qrCodeUrl: ''
          },
          filename: `relatorio-global-${format(new Date(), 'yyyy-MM-dd')}.pdf`
        })
      });

      const responseText = await response.text();
      console.log('Response status:', response.status);
      console.log('Response text (first 500 chars):', responseText.substring(0, 500));

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse response as JSON:', parseError);
        throw new Error(`Servidor retornou resposta inválida`);
      }

      if (!response.ok) {
        const errorMessage = data?.error || data?.message || `Erro ${response.status}: ${response.statusText}`;
        throw new Error(errorMessage);
      }

      // Check if HTML fallback is available (even if success is false or response not ok)
      if (data?.fallback_html || data?.html_available || (data?.success === false && data?.fallback_html)) {
        console.log('iLovePDF API failed, using HTML fallback with browser print');
        const htmlContent = data.fallback_html || data.html || '';
        
        // Open HTML in new window and trigger print dialog
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(htmlContent);
          printWindow.document.close();
          printWindow.focus();
          // Trigger print dialog automatically
          setTimeout(() => {
            printWindow.print();
            toast({ 
              title: 'Imprimir como PDF', 
              description: 'Use a opção "Salvar como PDF" na janela de impressão do navegador.',
              variant: 'default'
            });
          }, 500);
        } else {
          // If popup blocked, create download link for HTML
          const blob = new Blob([htmlContent], { type: 'text/html' });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `relatorio-global-${format(new Date(), 'yyyy-MM-dd')}.html`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          toast({ 
            title: 'Popup bloqueado', 
            description: 'O navegador bloqueou o popup. O relatório HTML foi baixado. Abra o arquivo e imprima para PDF (Ctrl+P).',
            variant: 'destructive'
          });
        }
        return;
      }

      // Only throw error if no fallback HTML was available
      if (data?.success === false && !data?.fallback_html && !data?.html_available) {
        throw new Error(data?.error || 'Falha ao gerar PDF');
      }

      // Check if PDF data is base64 encoded (can be 'pdf' or 'pdf_base64')
      const pdfBase64 = data?.pdf || data?.pdf_base64;
      if (pdfBase64) {
        // Decode base64 to blob
        try {
          const binaryString = atob(pdfBase64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: 'application/pdf' });
          
          if (blob.size === 0) {
            throw new Error('PDF gerado está vazio (0 bytes)');
          }
          
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `relatorio-global-${format(new Date(), 'yyyy-MM-dd')}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          toast({ title: 'PDF gerado com sucesso!' });
        } catch (decodeError: any) {
          console.error('Error decoding PDF:', decodeError);
          throw new Error(`Erro ao processar PDF: ${decodeError.message}`);
        }
      } else if (data?.pdf_url) {
        // If URL provided, download from URL
        const a = document.createElement('a');
        a.href = data.pdf_url;
        a.download = `relatorio-global-${format(new Date(), 'yyyy-MM-dd')}.pdf`;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast({ title: 'PDF gerado com sucesso!' });
      } else {
        throw new Error('Resposta do servidor não contém dados de PDF válidos');
      }
    } catch (error: any) {
      console.error('Error exporting PDF:', error);
      toast({ title: 'Erro ao gerar PDF', description: error.message, variant: 'destructive' });
    }
  };


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Relatórios Globais</h1>
          <p className="text-muted-foreground">Análise completa do sistema PortaControl</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportPDF}>
            <FileText className="mr-2 h-4 w-4" />Exportar PDF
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
                <SelectItem value="day">Hoje</SelectItem>
                <SelectItem value="week">Esta Semana</SelectItem>
                <SelectItem value="month">Este Mês</SelectItem>
                <SelectItem value="year">Este Ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
              <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Empresas</SelectItem>
                {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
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
                <p className="text-sm text-muted-foreground">Total Visitantes</p>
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
                <p className="text-sm text-muted-foreground">Ativos</p>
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
                <p className="text-sm text-muted-foreground">Msgs WhatsApp</p>
                <p className="text-3xl font-bold text-success">{loading ? '-' : stats.whatsappMessages}</p>
              </div>
              <div className="p-3 rounded-xl bg-success/10 text-success"><MessageSquare className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Msgs Email</p>
                <p className="text-3xl font-bold text-info">{loading ? '-' : stats.emailMessages}</p>
              </div>
              <div className="p-3 rounded-xl bg-info/10 text-info"><Mail className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* By Company */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" />Por Empresa</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-10 bg-muted animate-pulse rounded" />) : companyStats.slice(0, 5).map((c, i) => (
              <div key={c.id} className="flex items-center gap-3">
                <span className="text-sm font-medium w-8 text-center">{i + 1}º</span>
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span>{c.name}</span>
                    <span className="font-medium">{c.visitorCount} visitantes</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${(c.visitorCount / (stats.total || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Messages by Company */}
        <Card className="border-border/50">
          <CardHeader><CardTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" />Mensagens por Empresa</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? [1, 2, 3].map(i => <div key={i} className="h-10 bg-muted animate-pulse rounded" />) : companyStats.filter(c => c.messageCount > 0).slice(0, 5).map((c, i) => (
              <div key={c.id} className="flex items-center gap-3">
                <span className="text-sm font-medium w-8 text-center">{i + 1}º</span>
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span>{c.name}</span>
                    <span className="font-medium">{c.messageCount} mensagens</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${(c.messageCount / (stats.totalMessages || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
            {!loading && companyStats.filter(c => c.messageCount > 0).length === 0 && (
              <p className="text-center text-muted-foreground py-4">Sem mensagens</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Visitors Table */}
      <Card className="border-border/50">
        <CardHeader><CardTitle>Visitantes Recentes (Global)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="hidden md:table-cell">Empresa</TableHead>
                <TableHead className="hidden lg:table-cell">Departamento</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">A carregar...</TableCell></TableRow>
              ) : filteredVisitors.slice(0, 10).map(v => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">{v.full_name}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{v.companies?.name || '-'}</TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">{v.departments?.name || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={v.status === 'checked_in' ? 'default' : v.status === 'checked_out' ? 'secondary' : 'outline'} className={v.status === 'checked_in' ? 'bg-accent text-accent-foreground' : ''}>
                      {v.status === 'checked_in' ? 'Ativo' : v.status === 'checked_out' ? 'Saiu' : 'Pendente'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{format(new Date(v.created_at), 'dd/MM/yyyy')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
