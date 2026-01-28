
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings, Mail, Shield, Save, CreditCard, FileText, Eye, Download, Printer, Zap, User, MessageSquare, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";

// Replicated template logic matches supabase/functions/_shared/templates.ts
const invoiceTemplatePreview = (data: any) => {
  const {
    invoiceNumber,
    issueDate,
    dueDate,
    customer,
    items,
    subtotal,
    total,
    logoUrl,
    nextBillingDate,
    transactionRef,
    qrCodeUrl
  } = data;

  return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #333; margin: 0; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; border: 1px solid #eee; background: white; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 12px; margin-bottom: 4px; }
    .value { font-size: 12px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; background-color: #000; color: #fff; padding: 12px 15px; font-size: 12px; text-transform: uppercase; font-weight: bold; }
    .table td { padding: 15px; border-bottom: 1px solid #eee; font-size: 12px; }
    .text-right { text-align: right; }
    .table th.text-right { text-align: right; }
    .totals { margin-left: auto; width: 400px; padding-right: 15px; }
    .total-row { display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid #eee; font-size: 12px; }
    .total-row.final { border-bottom: none; font-size: 18px; font-weight: bold; border-top: 2px solid #333; margin-top: 10px; padding: 20px 0; }
    .footer { margin-top: 60px; background-color: #000; color: #fff; padding: 15px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
    .footer-left { text-align: left; }
    .footer-right { text-align: right; font-weight: bold; }
    .qr-code { max-width: 100px; margin-top: 20px; }
    @media print {
      body { padding: 0; background: white; }
      .container { border: none; padding: 0; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="container" id="printable-content">
    <div class="header">
      <div>
        <div class="title">Fatura</div>
        <div class="meta-item">
          <div class="label">Número do documento</div>
          <div class="value">FAT-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de emissão</div>
          <div class="value">${issueDate}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de vencimento</div>
          <div class="value">${dueDate}</div>
        </div>
        ${nextBillingDate ? `
        <div class="meta-item">
          <div class="label">Data da próxima renovação</div>
          <div class="value">${nextBillingDate}</div>
        </div>` : ''}
        ${transactionRef ? `
        <div class="meta-item">
          <div class="label">Referência da transação</div>
          <div class="value">${transactionRef}</div>
        </div>` : ''}
      </div>
      <div class="text-right">
        <img src="${logoUrl}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>EASYHOST MOÇAMBIQUE, SA</strong><br>
          Av. de Moçambique Nº 1843 Sobre/Loja<br>
          Bairro do Jardim, Edifício PAEMO/EDM<br>
          Maputo - Moçambique<br>
          Tel: (+258) 21 610 040 | Cel: (+258) 84 2828 600<br>
          Email: comercial@easyhost.co.mz<br>
          NUIT: 4008472211
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="label">Cobrar a</div>
        <div class="value">
          <strong>${customer.name}</strong><br>
          ${customer.address || ''}<br>
          ${customer.city || ''}<br>
          ${customer.nuit ? `NUIT: ${customer.nuit}` : ''}
        </div>
      </div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Descrição</th>
          <th class="text-right">Qtd.</th>
          <th class="text-right">Preço unitário</th>
          <th class="text-right">Montante</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item: any) => `
        <tr>
          <td>
            <strong>${item.description}</strong><br>
            <span style="color: #666; font-size: 10px;">${item.subtext || ''}</span>
          </td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${item.unitPrice}</td>
          <td class="text-right">${item.amount}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div class="total-row">
        <span>Subtotal</span>
        <span>${subtotal}</span>
      </div>
      <div class="total-row final">
        <span>Total</span>
        <span>${total}</span>
      </div>
       <div class="total-row final">
        <span>Montante devido</span>
        <span>${total}</span>
      </div>
    </div>

    <div class="footer">
      <div class="footer-left">
        Documento Processado Pelo Computador | EasyERP - Sistema de Gestão Comercial
      </div>
      <div class="footer-right">
        www.easyERP.co.mz
      </div>
    </div>
    ${qrCodeUrl ? `
    <div style="text-align: center; margin-top: 20px;">
      <img src="${qrCodeUrl}" class="qr-code" alt="QR Code para Re-imprimir" />
      <div style="font-size: 10px; color: #666; margin-top: 5px;">Digitalize para re-imprimir este documento</div>
    </div>` : ''}
  </div>
</body>
</html>
  `;
}

const receiptTemplatePreview = (data: any) => {
  const {
    invoiceNumber,
    paymentDate,
    customer,
    items,
    total,
    logoUrl,
    paymentMethod,
    nextBillingDate,
    transactionRef,
    qrCodeUrl
  } = data;

  return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #333; margin: 0; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; border: 1px solid #eee; background: white; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 12px; margin-bottom: 4px; }
    .value { font-size: 12px; }
    .payment-summary { font-size: 24px; font-weight: bold; margin: 50px 0; border-bottom: 2px solid #333; padding-bottom: 25px; text-align: right; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; background-color: #000; color: #fff; padding: 12px 15px; font-size: 12px; text-transform: uppercase; font-weight: bold; }
    .table td { padding: 15px; border-bottom: 1px solid #eee; font-size: 12px; }
    .text-right { text-align: right; }
    .table th.text-right { text-align: right; }
    .footer { margin-top: 60px; background-color: #000; color: #fff; padding: 15px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
    .footer-left { text-align: left; }
    .footer-right { text-align: right; font-weight: bold; }
    .qr-code { max-width: 100px; margin-top: 20px; }
    @media print {
      body { padding: 0; background: white; }
      .container { border: none; padding: 0; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="container" id="printable-content">
    <div class="header">
      <div>
        <div class="title">Recibo</div>
        <div class="meta-item">
          <div class="label">Número do documento</div>
          <div class="value">REC-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Pagamento referente à Fatura</div>
          <div class="value">FAT-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data do pagamento</div>
          <div class="value">${paymentDate}</div>
        </div>
        ${nextBillingDate ? `
        <div class="meta-item">
          <div class="label">Data da próxima renovação</div>
          <div class="value">${nextBillingDate}</div>
        </div>` : ''}
        ${transactionRef ? `
        <div class="meta-item">
          <div class="label">Referência da transação</div>
          <div class="value">${transactionRef}</div>
        </div>` : ''}
      </div>
      <div class="text-right">
        <img src="${logoUrl}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>EASYHOST MOÇAMBIQUE, SA</strong><br>
          Av. de Moçambique Nº 1843 Sobre/Loja<br>
          Bairro do Jardim, Edifício PAEMO/EDM<br>
          Maputo - Moçambique<br>
          Tel: (+258) 21 610 040 | Cel: (+258) 84 2828 600<br>
          Email: comercial@easyhost.co.mz<br>
          NUIT: 4008472211
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="label">Cobrar a</div>
        <div class="value">
          <strong>${customer.name}</strong><br>
          ${customer.address || ''}<br>
          ${customer.city || ''}<br>
          ${customer.nuit ? `NUIT: ${customer.nuit}` : ''}
        </div>
      </div>
    </div>

    <div class="payment-summary">
      ${total} pago em ${paymentDate}
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Descrição</th>
          <th class="text-right">Qtd.</th>
          <th class="text-right">Preço unitário</th>
          <th class="text-right">Montante</th>
        </tr>
      </thead>
      <tbody>
         ${items.map((item: any) => `
        <tr>
          <td>
            <strong>${item.description}</strong><br>
            <span style="color: #666; font-size: 10px;">${item.subtext || ''}</span>
          </td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${item.unitPrice}</td>
          <td class="text-right">${item.amount}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="margin-top: 50px;">
      <h3 style="border-bottom: 2px solid #333; padding-bottom: 10px; font-size: 14px;">Histórico de pagamentos</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Método de pagamento</th>
            <th class="text-right">Data</th>
            <th class="text-right">Montante pago</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${paymentMethod || 'M-Pesa / Cartão'}</td>
            <td class="text-right">${paymentDate}</td>
            <td class="text-right">${total}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <div class="footer-left">
        Documento Processado Pelo Computador | EasyERP - Sistema de Gestão Comercial
      </div>
      <div class="footer-right">
        www.easyERP.co.mz
      </div>
    </div>
    ${qrCodeUrl ? `
    <div style="text-align: center; margin-top: 20px;">
      <img src="${qrCodeUrl}" class="qr-code" alt="QR Code para Re-imprimir" />
      <div style="font-size: 10px; color: #666; margin-top: 5px;">Digitalize para re-imprimir este documento</div>
    </div>` : ''}
  </div>
</body>
</html>
  `;
}

export default function SuperAdminSettings() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('general');
  const [profile, setProfile] = useState({ full_name: '', phone: '', avatar_url: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewType, setPreviewType] = useState<'invoice' | 'receipt'>('invoice');

  // Settings State
  const [generalConfig, setGeneralConfig] = useState({
    system_name: 'PortaControl',
    system_url: '',
    timezone: 'Africa/Maputo',
    language: 'pt',
    maintenance_mode: false,
    registrations_active: true
  });



  const [smtpConfig, setSmtpConfig] = useState({
    host: '',
    port: '587',
    username: '',
    password: '',
    from_email: '',
    from_name: 'EASYHOST'
  });
  const [evolutionConfig, setEvolutionConfig] = useState({
    baseUrl: '',
    apiKey: ''
  });
  const [testEmail, setTestEmail] = useState('emenjoseph7@gmail.com');
  const [testingEmail, setTestingEmail] = useState(false);

  useEffect(() => {
    fetchSettings();
    if (user) fetchProfile();
  }, [user]);

  const fetchProfile = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (data) {
      setProfile({ full_name: data.full_name || '', phone: data.phone || '', avatar_url: data.avatar_url || '' });
    }
  };

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: profile.full_name,
      phone: profile.phone
    }).eq('id', user.id);

    if (error) {
      toast({ title: "Erro", description: "Erro ao atualizar perfil", variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Perfil atualizado com sucesso" });
    }
    setSaving(false);
  };

  const fetchSettings = async () => {
    console.log('[SuperAdminSettings] Fetching settings...');
    console.log('[SuperAdminSettings] Current user:', user?.id, user?.email);
    
    // Check if user is super admin
    if (user) {
      const { data: roles, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);
      console.log('[SuperAdminSettings] User ID:', user.id);
      console.log('[SuperAdminSettings] User email:', user.email);
      console.log('[SuperAdminSettings] User roles:', roles, 'Error:', roleError);
      
      const isSuperAdmin = roles?.some(r => r.role === 'super_admin');
      console.log('[SuperAdminSettings] Is super admin?', isSuperAdmin);
      
      if (!isSuperAdmin) {
        console.warn('[SuperAdminSettings] ⚠️ User does not have super_admin role. Cannot access SMTP settings.');
        console.warn('[SuperAdminSettings] Current roles:', roles?.map(r => r.role).join(', '));
      }
    }
    
    const { data, error } = await supabase.from('system_settings').select('*');
    
    if (error) {
      console.error('[SuperAdminSettings] Error fetching settings:', error);
      toast({ 
        title: 'Erro', 
        description: `Erro ao carregar configurações: ${error.message}`, 
        variant: 'destructive' 
      });
      return;
    }
    
    console.log('[SuperAdminSettings] Settings data:', data);
    console.log('[SuperAdminSettings] Number of settings:', data?.length);
    
    if (data && data.length > 0) {
      const configMap: any = {};
      data.forEach(item => { 
        console.log(`[SuperAdminSettings] Found setting: ${item.key}`, item.value);
        configMap[item.key] = item.value; 
      });

      console.log('[SuperAdminSettings] Config map keys:', Object.keys(configMap));
      console.log('[SuperAdminSettings] Config map:', configMap);

      if (configMap.general_config) {
        console.log('[SuperAdminSettings] Setting general_config:', configMap.general_config);
        setGeneralConfig({ ...generalConfig, ...configMap.general_config });
      }
      
      if (configMap.smtp_config) {
        // Ensure port is converted to string if it's a number
        const smtpData = configMap.smtp_config;
        console.log('[SuperAdminSettings] ✅ Found smtp_config:', smtpData);
        const newSmtpConfig = {
          host: smtpData.host || '',
          port: smtpData.port ? String(smtpData.port) : '587',
          username: smtpData.username || '',
          password: smtpData.password || '',
          from_email: smtpData.from_email || '',
          from_name: smtpData.from_name || ''
        };
        console.log('[SuperAdminSettings] New SMTP config to set:', newSmtpConfig);
        setSmtpConfig(newSmtpConfig);
      } else {
        console.warn('[SuperAdminSettings] ❌ No smtp_config found in configMap');
        console.warn('[SuperAdminSettings] Available keys:', Object.keys(configMap));
        
        // Try to fetch smtp_config directly
        console.log('[SuperAdminSettings] Attempting direct fetch of smtp_config...');
        const { data: smtpData, error: smtpError } = await supabase
          .from('system_settings')
          .select('value')
          .eq('key', 'smtp_config')
          .maybeSingle();
        
        console.log('[SuperAdminSettings] Direct fetch result:', { smtpData, smtpError });
        
        // If no data returned (RLS blocking) or error, try RPC function
        if (smtpError || !smtpData) {
          if (smtpError) {
            console.error('[SuperAdminSettings] Error fetching smtp_config directly:', smtpError);
            console.error('[SuperAdminSettings] Error details:', JSON.stringify(smtpError, null, 2));
          } else {
            console.warn('[SuperAdminSettings] No data returned (RLS likely blocking)');
          }
          
          // If RLS is blocking, try using RPC function
          console.log('[SuperAdminSettings] Attempting to fetch via RPC function...');
          try {
            const { data: rpcData, error: rpcError } = await supabase.rpc('get_system_setting', { 
              setting_key: 'smtp_config' 
            });
            console.log('[SuperAdminSettings] RPC result:', { rpcData, rpcError });
            
            if (!rpcError && rpcData) {
              console.log('[SuperAdminSettings] ✅ Found smtp_config via RPC:', rpcData);
              const smtpValue = rpcData;
              const newSmtpConfig = {
                host: smtpValue.host || '',
                port: smtpValue.port ? String(smtpValue.port) : '587',
                username: smtpValue.username || '',
                password: smtpValue.password || '',
                from_email: smtpValue.from_email || '',
                from_name: smtpValue.from_name || ''
              };
              console.log('[SuperAdminSettings] Setting SMTP config from RPC:', newSmtpConfig);
              setSmtpConfig(newSmtpConfig);
            } else if (rpcError) {
              console.error('[SuperAdminSettings] RPC error:', rpcError);
            }
          } catch (rpcErr) {
            console.error('[SuperAdminSettings] RPC function error:', rpcErr);
          }
        } else if (smtpData) {
          console.log('[SuperAdminSettings] ✅ Found smtp_config via direct fetch:', smtpData.value);
          const smtpValue = smtpData.value;
          const newSmtpConfig = {
            host: smtpValue.host || '',
            port: smtpValue.port ? String(smtpValue.port) : '587',
            username: smtpValue.username || '',
            password: smtpValue.password || '',
            from_email: smtpValue.from_email || '',
            from_name: smtpValue.from_name || ''
          };
          console.log('[SuperAdminSettings] Setting SMTP config from direct fetch:', newSmtpConfig);
          setSmtpConfig(newSmtpConfig);
        } else {
          // smtpData is null but no error - RLS is silently blocking
          console.warn('[SuperAdminSettings] ❌ smtp_config not found even with direct fetch (RLS blocking)');
          console.warn('[SuperAdminSettings] Attempting to fetch via RPC function as fallback...');
          
          try {
            const { data: rpcData, error: rpcError } = await supabase.rpc('get_system_setting', { 
              setting_key: 'smtp_config' 
            });
            console.log('[SuperAdminSettings] RPC result:', { rpcData, rpcError });
            
            if (!rpcError && rpcData) {
              console.log('[SuperAdminSettings] ✅ Found smtp_config via RPC:', rpcData);
              const smtpValue = rpcData;
              const newSmtpConfig = {
                host: smtpValue.host || '',
                port: smtpValue.port ? String(smtpValue.port) : '587',
                username: smtpValue.username || '',
                password: smtpValue.password || '',
                from_email: smtpValue.from_email || '',
                from_name: smtpValue.from_name || ''
              };
              console.log('[SuperAdminSettings] Setting SMTP config from RPC:', newSmtpConfig);
              setSmtpConfig(newSmtpConfig);
            } else if (rpcError) {
              console.error('[SuperAdminSettings] RPC error:', rpcError);
              console.warn('[SuperAdminSettings] User may not have super_admin role or RPC function is not accessible.');
            }
          } catch (rpcErr) {
            console.error('[SuperAdminSettings] RPC function error:', rpcErr);
          }
        }
      }
    } else {
      console.warn('[SuperAdminSettings] No settings data returned');
    }

    // Fetch Evolution API config separately as it's in system_integrations
    const { data: result } = await supabase
      .from('system_integrations' as any)
      .select('config')
      .eq('service_name', 'evolution_api')
      .maybeSingle();

    const dataEvolution = result as any;

    if (dataEvolution?.config) {
      setEvolutionConfig(dataEvolution.config as any);
    }

    setLoading(false);
  };

  const saveSettings = async () => {
    setSaving(true);

    // Verify user is super admin before saving
    if (user) {
      const { data: roles, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);
      
      console.log('[SuperAdminSettings] Saving settings - User roles:', roles, 'Error:', roleError);
      
      const isSuperAdmin = roles?.some(r => r.role === 'super_admin');
      console.log('[SuperAdminSettings] Is super admin?', isSuperAdmin);
      
      if (!isSuperAdmin) {
        toast({
          title: 'Erro de Permissão',
          description: `Apenas super admins podem salvar configurações do sistema. Seu papel atual: ${roles?.map(r => r.role).join(', ') || 'Nenhum'}. Contacte um super admin para adicionar o papel 'super_admin' ao seu utilizador.`,
          variant: 'destructive'
        });
        setSaving(false);
        return;
      }
    }

    console.log('[SuperAdminSettings] Attempting to save general_config...');
    const { error: errorGeneral, data: dataGeneral } = await supabase.from('system_settings').upsert({
      key: 'general_config',
      value: generalConfig
    }, { onConflict: 'key' });
    
    console.log('[SuperAdminSettings] General config save result:', { errorGeneral, dataGeneral });

    console.log('[SuperAdminSettings] Attempting to save smtp_config...');
    const { error: errorSmtp, data: dataSmtp } = await supabase.from('system_settings').upsert({
      key: 'smtp_config',
      value: smtpConfig
    }, { onConflict: 'key' });
    
    console.log('[SuperAdminSettings] SMTP config save result:', { errorSmtp, dataSmtp });

    console.log('[SuperAdminSettings] Attempting to save evolution_api config...');
    const { error: errorEvolution, data: dataEvolution } = await supabase.from('system_integrations' as any).upsert({
      service_name: 'evolution_api',
      config: evolutionConfig
    }, { onConflict: 'service_name' });
    
    console.log('[SuperAdminSettings] Evolution config save result:', { errorEvolution, dataEvolution });

    const errors = [];
    if (errorGeneral) errors.push(`Geral: ${errorGeneral.message}`);
    if (errorSmtp) errors.push(`SMTP: ${errorSmtp.message}`);
    if (errorEvolution) errors.push(`WhatsApp: ${errorEvolution.message}`);

    if (errors.length > 0) {
      toast({
        title: 'Erro ao guardar',
        description: errors.join(' | '),
        variant: 'destructive'
      });
    } else {
      toast({ title: 'Configurações atualizadas com sucesso' });
    }
    setSaving(false);
  };

  const handleTestEmail = async (type: 'welcome' | 'invoice' | 'receipt') => {
    // Validate email before sending
    if (!testEmail || !testEmail.trim() || !testEmail.includes('@')) {
      toast({ 
        title: "Erro", 
        description: "Por favor, insira um email válido para teste", 
        variant: "destructive" 
      });
      return;
    }

    setTestingEmail(true);
    try {
      // Build payload - only include fields that have values
      const payload: any = {
        to_email: testEmail.trim(),
        type: type // Pass the template type to test-smtp
      };

      // Only include SMTP fields if they are configured (not empty)
      // This allows the function to fall back to global SMTP if fields are empty
      if (smtpConfig.from_email && smtpConfig.from_email.trim()) {
        payload.from_email = smtpConfig.from_email.trim();
      }
      if (smtpConfig.from_name && smtpConfig.from_name.trim()) {
        payload.from_name = smtpConfig.from_name.trim();
      }
      if (smtpConfig.host && smtpConfig.host.trim()) {
        payload.host = smtpConfig.host.trim();
      }
      if (smtpConfig.port && smtpConfig.port.trim() !== '') {
        const portNum = parseInt(smtpConfig.port);
        if (!isNaN(portNum) && portNum > 0) {
          payload.port = portNum;
        }
      }
      if (smtpConfig.username && smtpConfig.username.trim()) {
        payload.username = smtpConfig.username.trim();
      }
      if (smtpConfig.password && smtpConfig.password.trim()) {
        payload.password = smtpConfig.password.trim();
      }

      console.log('[SuperAdminSettings] Sending test email with payload:', {
        to_email: payload.to_email,
        type: payload.type,
        hasHost: !!payload.host,
        hasPort: !!payload.port,
        hasUsername: !!payload.username,
        hasPassword: !!payload.password
      });

      // Use test-smtp function which now supports template types
      // If no SMTP fields provided, it will use global SMTP
      const { data, error } = await supabase.functions.invoke('test-smtp', {
        body: payload
      });

      if (error) {
        console.error('[SuperAdminSettings] Test email error:', error);
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      toast({ 
        title: "Sucesso", 
        description: `Email de teste (${type}) enviado para ${testEmail}` 
      });
    } catch (err: any) {
      console.error('[SuperAdminSettings] Test email exception:', err);
      toast({ 
        title: "Erro", 
        description: err.message || err.error || "Falha ao enviar email de teste", 
        variant: "destructive" 
      });
    } finally {
      setTestingEmail(false);
    }
  };

  const testData = {
    invoiceNumber: 'TEST-2025-0001',
    issueDate: new Date().toLocaleDateString('pt-PT'),
    dueDate: new Date().toLocaleDateString('pt-PT'),
    paymentDate: new Date().toLocaleDateString('pt-PT'),
    nextBillingDate: new Date(new Date().setDate(new Date().getDate() + 30)).toLocaleDateString('pt-PT'),
    transactionRef: '550e8400-e29b-41d4-a716-446655440000',
    qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https%3A%2F%2Fportacontrol.com%2Finvoice%2FTEST-2025-0001',
    customer: {
      name: 'Cliente Exemplo Lda',
      address: 'Av. 24 de Julho, Maputo',
      city: 'Maputo',
      nuit: '123456789'
    },
    items: [
      {
        description: 'Plano Profissional',
        subtext: 'Mensalidade - Dezembro 2025',
        quantity: 1,
        unitPrice: '2,000.00 MZN',
        amount: '2,000.00 MZN'
      }
    ],
    subtotal: '2,000.00 MZN',
    total: '2,000.00 MZN',
    logoUrl: 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/logo-docs.png',
    paymentMethod: 'M-Pesa'
  };

  const getPreviewHtml = () => {
    return previewType === 'invoice'
      ? invoiceTemplatePreview(testData)
      : receiptTemplatePreview(testData);
  };

  const handleDownload = () => {
    const iframe = document.getElementById('preview-iframe') as HTMLIFrameElement;
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.print();
    }
  };


  const tabs = [
    { id: 'profile', label: 'Meu Perfil', icon: User },
    { id: 'general', label: 'Geral', icon: Settings },
    { id: 'communications', label: 'Comunicação', icon: Mail },
    { id: 'smtp', label: 'SMTP (Email)', icon: Mail },
    { id: 'templates', label: 'Modelos de Documentos', icon: FileText },
    { id: 'integrations', label: 'Integrações', icon: Zap },
    { id: 'whatsapp_global', label: 'WhatsApp Global', icon: MessageSquare },
    { id: 'docs', label: 'Guia de Integração', icon: FileText },
  ];

  if (loading) return <div className="flex justify-center p-8"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações do Sistema</h1>
        <p className="text-muted-foreground">Gerir configurações globais do PortaControl.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        <Card className="w-full md:w-64 h-fit border-border/50">
          <CardContent className="p-3 space-y-1">
            {tabs.map(tab => (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? 'secondary' : 'ghost'}
                className="w-full justify-start font-medium"
                onClick={() => {
                  if (tab.id === 'communications') {
                    navigate('/super-admin/communication');
                  } else {
                    setActiveTab(tab.id);
                  }
                }}
              >
                <tab.icon className="h-4 w-4 mr-2" />
                {tab.label}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card className="flex-1 border-border/50">
          <CardHeader>
            <CardTitle>Configurações {tabs.find(t => t.id === activeTab)?.label}</CardTitle>
            <CardDescription>
              {activeTab === 'general' && 'Definições básicas e estado do sistema.'}
              {activeTab === 'smtp' && 'Configuração de servidor de email para notificações.'}
              {activeTab === 'payments' && 'Integração com gateway de pagamentos.'}
              {activeTab === 'integrations' && 'Conexão com APIs externas (WhatsApp, etc).'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">

            {activeTab === 'whatsapp_global' && (
              <div className="space-y-6">
                <div className="p-4 border rounded-lg bg-green-50/30 border-green-200">
                  <h3 className="text-lg font-medium mb-2 flex items-center gap-2 text-green-700">
                    <MessageSquare className="h-5 w-5" />
                    Evolution API (WhatsApp Global)
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Configure a conexão master com a Evolution API. Esta configuração é usada para transmissões do sistema e chats de suporte.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Base URL</Label>
                      <Input
                        value={evolutionConfig.baseUrl}
                        onChange={(e) => setEvolutionConfig({ ...evolutionConfig, baseUrl: e.target.value })}
                        placeholder="https://api.seuwatsapp.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Global API Key</Label>
                      <Input
                        type="password"
                        value={evolutionConfig.apiKey}
                        onChange={(e) => setEvolutionConfig({ ...evolutionConfig, apiKey: e.target.value })}
                        placeholder="Sua API Key Global"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 border rounded-lg bg-muted/30">
                  <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                    <RefreshCw className="h-5 w-5 text-primary" />
                    Gerir Instância do Sistema
                  </h3>
                  <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl bg-background/50">
                    <div className="text-center space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Para ativar o WhatsApp Global do sistema, aceda ao painel de WhatsApp e crie uma instância sem selecionar nenhuma empresa.
                      </p>
                      <Button onClick={() => navigate('/super-admin/whatsapp')}>
                        Ir para Gestão de WhatsApp
                      </Button>
                    </div>
                  </div>
                </div>

                <Button onClick={saveSettings} disabled={saving} className="bg-primary">
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'A guardar...' : 'Guardar Configurações WhatsApp'}
                </Button>
              </div>
            )}


            {activeTab === 'integrations' && (
              <div className="space-y-6">
                <div className="p-4 border rounded-lg bg-muted/30 mb-6">
                  <h3 className="text-lg font-medium mb-2 flex items-center gap-2">
                    <Zap className="h-5 w-5 text-yellow-500" />
                    Integrações Externas
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    As configurações de integrações agora são geridas nas abas específicas para cada serviço.
                  </p>
                  <Button variant="outline" onClick={() => setActiveTab('whatsapp_global')}>
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Gerir WhatsApp (Evolution API)
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    Meu Perfil
                  </h3>

                  {/* Avatar Upload Section */}
                  <div className="mb-6 p-4 border rounded-lg bg-muted/30">
                    <Label className="text-base mb-3 block">Foto de Perfil</Label>
                    <div className="flex items-center gap-4">
                      <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                        {profile.avatar_url ? (
                          <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
                        ) : (
                          <User className="h-12 w-12 text-primary/50" />
                        )}
                      </div>
                      <div className="flex-1">
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file || !user) return;

                            const fileExt = file.name.split('.').pop();
                            const filePath = `${user.id}/avatar.${fileExt}`;

                            const { error: uploadError } = await supabase.storage
                              .from('avatars')
                              .upload(filePath, file, { upsert: true });

                            if (uploadError) {
                              toast({ title: "Erro", description: "Falha ao carregar avatar", variant: "destructive" });
                              return;
                            }

                            const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
                            setProfile({ ...profile, avatar_url: data.publicUrl });

                            await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', user.id);
                            toast({ title: "Sucesso", description: "Avatar atualizado" });
                          }}
                        />
                        <p className="text-xs text-muted-foreground mt-2">
                          Formatos aceites: JPG, PNG, GIF. Tamanho máximo: 2MB
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Completo</Label>
                      <Input
                        value={profile.full_name}
                        onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input value={user?.email || ''} disabled className="bg-muted" />
                    </div>
                  </div>
                </div>

                {/* Password Change Section */}
                <div className="p-4 border rounded-lg bg-muted/30 space-y-4">
                  <h4 className="text-base font-medium">Alterar Palavra-passe</h4>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <Label>Nova Palavra-passe</Label>
                      <Input
                        type="password"
                        placeholder="Mínimo 6 caracteres"
                        id="new-password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Confirmar Nova Palavra-passe</Label>
                      <Input
                        type="password"
                        placeholder="Confirme a nova palavra-passe"
                        id="confirm-password"
                      />
                    </div>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        const newPassword = (document.getElementById('new-password') as HTMLInputElement)?.value;
                        const confirmPassword = (document.getElementById('confirm-password') as HTMLInputElement)?.value;

                        if (!newPassword || newPassword.length < 6) {
                          toast({ title: "Erro", description: "Palavra-passe deve ter pelo menos 6 caracteres", variant: "destructive" });
                          return;
                        }

                        if (newPassword !== confirmPassword) {
                          toast({ title: "Erro", description: "As palavras-passe não coincidem", variant: "destructive" });
                          return;
                        }

                        const { error } = await supabase.auth.updateUser({ password: newPassword });

                        if (error) {
                          toast({ title: "Erro", description: error.message, variant: "destructive" });
                        } else {
                          toast({ title: "Sucesso", description: "Palavra-passe alterada com sucesso" });
                          (document.getElementById('new-password') as HTMLInputElement).value = '';
                          (document.getElementById('confirm-password') as HTMLInputElement).value = '';
                        }
                      }}
                    >
                      Alterar Palavra-passe
                    </Button>
                  </div>
                </div>

                <Button onClick={saveProfile} disabled={saving} className="bg-primary">
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'A guardar...' : 'Atualizar Perfil'}
                </Button>
              </div>
            )}

            {activeTab === 'general' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome do Sistema</Label>
                    <Input
                      value={generalConfig.system_name}
                      onChange={(e) => setGeneralConfig({ ...generalConfig, system_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>URL do Sistema</Label>
                    <Input
                      value={generalConfig.system_url}
                      onChange={(e) => setGeneralConfig({ ...generalConfig, system_url: e.target.value })}
                      placeholder="https://portacontrol.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Fuso Horário</Label>
                    <Select
                      value={generalConfig.timezone}
                      onValueChange={(v) => setGeneralConfig({ ...generalConfig, timezone: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Africa/Maputo">África/Maputo (GMT+2)</SelectItem>
                        <SelectItem value="Europe/Lisbon">Lisboa (GMT+0)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Idioma Padrão</Label>
                    <Select
                      value={generalConfig.language}
                      onValueChange={(v) => setGeneralConfig({ ...generalConfig, language: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pt">Português</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-4 border rounded-lg bg-muted/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">Modo de Manutenção</Label>
                      <p className="text-sm text-muted-foreground">
                        Se ativo, apenas administradores podem aceder ao sistema.
                      </p>
                    </div>
                    <Switch
                      checked={generalConfig.maintenance_mode}
                      onCheckedChange={(checked) => setGeneralConfig({ ...generalConfig, maintenance_mode: checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">Registos de Novas Empresas</Label>
                      <p className="text-sm text-muted-foreground">
                        Permitir que novos clientes criem contas.
                      </p>
                    </div>
                    <Switch
                      checked={generalConfig.registrations_active}
                      onCheckedChange={(checked) => setGeneralConfig({ ...generalConfig, registrations_active: checked })}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'smtp' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Servidor SMTP</Label>
                      <Input
                        value={smtpConfig.host}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                        placeholder="smtp.exemplo.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Porta</Label>
                      <Input
                        value={smtpConfig.port}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, port: e.target.value })}
                        placeholder="587"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Utilizador</Label>
                      <Input
                        value={smtpConfig.username}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, username: e.target.value })}
                        placeholder="user@exemplo.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Senha</Label>
                      <Input
                        type="password"
                        value={smtpConfig.password}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, password: e.target.value })}
                        placeholder="••••••••"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t">
                    <div className="space-y-2">
                      <Label>Email de Envio (From)</Label>
                      <Input
                        value={smtpConfig.from_email}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, from_email: e.target.value })}
                        placeholder="no-reply@seu-sistema.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Nome do Remetente</Label>
                      <Input
                        value={smtpConfig.from_name}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, from_name: e.target.value })}
                        placeholder="PortaControl Admin"
                      />
                    </div>
                  </div>

                  <div className="p-4 border rounded-lg bg-primary/5 space-y-4 mt-6">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      Testar Envio de Emails
                    </h3>
                    <div className="flex flex-col md:flex-row gap-4 items-end">
                      <div className="flex-1 space-y-2 w-full">
                        <Label>Email de Destino</Label>
                        <Input
                          value={testEmail}
                          onChange={(e) => setTestEmail(e.target.value)}
                          placeholder="exemplo@gmail.com"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTestEmail('welcome')}
                          disabled={testingEmail}
                        >
                          Teste Boas-vindas
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTestEmail('invoice')}
                          disabled={testingEmail}
                        >
                          Teste Fatura
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTestEmail('receipt')}
                          disabled={testingEmail}
                        >
                          Teste Recibo
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'templates' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Modelos de Documentos
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 border rounded-lg space-y-3">
                      <Label className="text-base">Fatura (Invoice)</Label>
                      <p className="text-sm text-muted-foreground">Enviada após a criação da intenção de pagamento.</p>
                      <Button variant="outline" size="sm" onClick={() => { setPreviewType('invoice'); setShowPreview(true); }}>
                        <Eye className="h-4 w-4 mr-2" />
                        Visualizar Fatura
                      </Button>
                    </div>
                    <div className="p-4 border rounded-lg space-y-3">
                      <Label className="text-base">Recibo (Receipt)</Label>
                      <p className="text-sm text-muted-foreground">Enviado após a confirmação do pagamento.</p>
                      <Button variant="outline" size="sm" onClick={() => { setPreviewType('receipt'); setShowPreview(true); }}>
                        <Eye className="h-4 w-4 mr-2" />
                        Visualizar Recibo
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'docs' && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Zap className="h-6 w-6 text-yellow-500" />
                    Guia de Integração Evolution API (WhatsApp)
                  </h3>
                  <div className="prose prose-sm max-w-none space-y-4">
                    <p>
                      Para que o sistema envie mensagens automáticas via WhatsApp (boas-vindas, notificações de entrada/saída, faturas), é necessário integrar com uma instância da <strong>Evolution API</strong>.
                    </p>
                    <div className="bg-muted p-4 rounded-lg space-y-3">
                      <h4 className="font-semibold">Passos para Configuração:</h4>
                      <ol className="list-decimal list-inside space-y-2">
                        <li>Aceda ao seu painel da Evolution API.</li>
                        <li>Crie uma nova instância (ex: <code>EASYHOST_MAIN</code>).</li>
                        <li>Nas configurações da instância, ative o <strong>Webhook</strong>.</li>
                        <li>Aponte o Webhook para a URL do sistema (disponível sob consulta).</li>
                        <li>Copie a <strong>Base URL</strong> e a <strong>Global API Key</strong> e cole na aba "Integrações" aqui no sistema.</li>
                      </ol>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Mail className="h-6 w-6 text-primary" />
                    Guia de Integração SMTP (Email)
                  </h3>
                  <div className="prose prose-sm max-w-none space-y-4">
                    <p>
                      O sistema permite que utilize o seu próprio servidor de email para enviar comunicações, garantindo maior entregabilidade e personalização.
                    </p>
                    <div className="bg-muted p-4 rounded-lg space-y-3">
                      <h4 className="font-semibold">Parâmetros Comuns:</h4>
                      <ul className="list-disc list-inside space-y-2">
                        <li><strong>Host:</strong> O endereço do servidor (ex: <code>smtp.gmail.com</code> ou <code>mail.empresa.co.mz</code>).</li>
                        <li><strong>Porta:</strong> Geralmente <code>587</code> (com STARTTLS) ou <code>465</code> (com SSL).</li>
                        <li><strong>Utilizador/Senha:</strong> As credenciais da sua conta de email.</li>
                        <li><strong>Email de Envio (From):</strong> O endereço que aparecerá para o destinatário (deve ser válido no servidor).</li>
                      </ul>
                    </div>
                    <p className="text-xs text-muted-foreground italic">
                      Dica: Se usar o Gmail, lembre-se de criar uma "Senha de App" nas configurações de segurança da Google.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <Button onClick={activeTab === 'profile' ? saveProfile : saveSettings} disabled={saving} className="w-full md:w-auto bg-primary">
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'A guardar...' : 'Guardar Alterações'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-[900px] h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle>Pré-visualização do Documento</DialogTitle>
            <DialogDescription>
              Visualize como o documento será impresso ou enviado ao cliente.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 w-full bg-muted overflow-hidden border-y relative">
            <iframe
              id="preview-iframe"
              srcDoc={getPreviewHtml()}
              title="Document Preview"
              className="w-full h-full bg-white transition-opacity duration-300"
            />
          </div>

          <DialogFooter className="p-4 bg-background">
            <div className="flex w-full justify-between items-center">
              <div className="flex gap-2">
                <Button
                  variant={previewType === 'invoice' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setPreviewType('invoice')}
                >
                  Fatura
                </Button>
                <Button
                  variant={previewType === 'receipt' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setPreviewType('receipt')}
                >
                  Recibo
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimir / PDF
                </Button>
                <Button size="sm" onClick={() => setShowPreview(false)}>
                  Fechar
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
