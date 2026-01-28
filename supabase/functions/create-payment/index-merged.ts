
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Inline templates to avoid shared module issues
const invoiceTemplate = (data: any) => {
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
          <div class="label">Número da fatura</div>
          <div class="value">${invoiceNumber}</div>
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
        <img src="${logoUrl || 'https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/logo-red.png'}" class="logo" alt="Logo" />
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
};

const receiptTemplate = (data: any) => {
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
          <div class="label">Número da fatura</div>
          <div class="value">${invoiceNumber}</div>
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
        <img src="${logoUrl || 'https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/logo-red.png'}" class="logo" alt="Logo" />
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
};

const welcomeTemplate = (data: any) => {
    const { companyName, planName, userEmail } = data;

    return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #333; line-height: 1.6; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .header { text-align: center; margin-bottom: 40px; background-color: #D32F2F; padding: 30px; border-radius: 8px; color: white; }
    .logo { max-width: 200px; }
    .logo-container { background-color: rgba(255,255,255,0.9); padding: 5px 10px; border-radius: 4px; display: inline-block; }
    .title { font-size: 28px; font-weight: bold; color: #1e293b; margin: 30px 0 20px; }
    .content { font-size: 16px; color: #475569; }
    .highlight { background-color: #fef2f2; border-left: 4px solid #D32F2F; padding: 20px; margin: 30px 0; }
    .cta-button { display: inline-block; background-color: #D32F2F; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
    .footer { margin-top: 50px; padding-top: 30px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #94a3b8; text-align: center; background-color: #000; color: #fff; padding: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo-container">
        <img src="https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/logo-red.png" class="logo" alt="PortaControl" />
      </div>
      <div style="margin-top: 10px; font-weight: bold; font-size: 20px; letter-spacing: 1px;">PORTACONTROL</div>
    </div>
    
    <h1 class="title">Bem-vindo ao PortaControl! 🎉</h1>
    
    <div class="content">
      <p>Olá,</p>
      
      <p>É com grande prazer que damos as boas-vindas à <strong>${companyName}</strong> ao PortaControl!</p>
      
      <p>A sua conta foi criada com sucesso e já está pronta para usar. Aqui está um resumo da sua subscrição:</p>
      
      <div class="highlight">
        <strong>Plano Ativo:</strong> ${planName}<br>
        <strong>Email da Conta:</strong> ${userEmail}
      </div>
      
      <p><strong>Próximos Passos:</strong></p>
      <ol>
        <li>Aceda ao seu dashboard e configure os departamentos da sua empresa</li>
        <li>Adicione utilizadores à sua equipa</li>
        <li>Comece a registar visitantes e a gerir o acesso às suas instalações</li>
      </ol>
      
      <div style="text-align: center;">
        <a href="https://portacontrol.com/dashboard" class="cta-button">Aceder ao Dashboard</a>
      </div>
      
      <p>Se tiver alguma dúvida ou precisar de ajuda, não hesite em contactar a nossa equipa de suporte.</p>
      
      <p>Obrigado por escolher o PortaControl!</p>
      
      <p style="margin-top: 30px;">
        Cumprimentos,<br>
        <strong>Equipa PortaControl</strong>
      </p>
    </div>
    
    <div class="footer">
      <strong>EASYHOST MOÇAMBIQUE, SA</strong><br>
      Av. de Moçambique Nº 1843 Sobre/Loja, Bairro do Jardim<br>
      Maputo - Moçambique<br>
      Tel: (+258) 21 610 040 | Cel: (+258) 84 2828 600<br>
      Email: comercial@easyhost.co.mz | NUIT: 4008472211
    </div>
  </div>
</body>
</html>
  `;
};

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders })
    }

    try {
        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const requestBody = await req.json();
        console.log('Received payment request:', requestBody);

        const {
            amount,
            mzn_amount,
            paymentMethod,
            phoneNumber,
            companyId,
            planId,
            currency: requestedCurrency
        } = requestBody;

        console.log('Parsed values:', { amount, mzn_amount, paymentMethod, phoneNumber, companyId, planId, requestedCurrency });

        const finalMznAmount = mzn_amount || amount;
        const exchangeRate = mzn_amount ? (mzn_amount / amount) : 1;

        console.log('Calculated:', { finalMznAmount, exchangeRate });

        // 1. Get Payment Config from DB
        const { data: configData, error: configError } = await supabase
            .from('system_settings')
            .select('value')
            .eq('key', 'debito_config')
            .single()

        if (configError || !configData?.value) {
            console.error('Config Error:', configError)
            throw new Error('Payment configuration not found')
        }

        const config = typeof configData.value === 'string'
            ? JSON.parse(configData.value)
            : configData.value

        if (!config.api_key) {
            throw new Error('API Key configuration missing')
        }

        if (!config.methods?.[paymentMethod]) {
            throw new Error(`Payment method ${paymentMethod} is currently disabled`)
        }

        const isTest = companyId === 'TEST_PAYMENT' || planId === 'TEST';
        let company = null;
        let plan = null;
        let customerEmail = null;

        if (isTest) {
            company = {
                name: 'Empresa de Teste',
                address: 'Endereço de Teste',
                city: 'Cidade de Teste',
                cnpj: '123456789',
                email: 'test@example.com'
            };
            plan = {
                name: 'Plano de Teste',
                currency: 'MZN',
                price: 100
            };
            customerEmail = 'test@example.com';
        } else {
            // 2. Fetch Company and Plan Details for Invoice
            const { data: companyData } = await supabase.from('companies').select('*').eq('id', companyId).single();
            const { data: planData } = await supabase.from('plans').select('*').eq('id', planId).single();

            if (!companyData || !planData) {
                throw new Error('Company or Plan not found for invoicing');
            }
            company = companyData;
            plan = planData;
            customerEmail = company.email;
        }

        if (!customerEmail && !isTest) {
            throw new Error('Company email not found for invoicing');
        }

        // 3. Create Pending Invoice
        let invoice = null;
        if (isTest) {
            invoice = {
                id: '00000000-0000-0000-0000-000000000000',
                invoice_number: 'INV-TEST-' + Date.now(),
                created_at: new Date().toISOString(),
                due_date: new Date().toISOString()
            };
        } else {
            const { data: invoiceData, error: invoiceError } = await supabase
                .from('invoices')
                .insert({
                    company_id: companyId,
                    plan_id: planId,
                    status: 'pending',
                    amount: amount,
                    mzn_amount: finalMznAmount,
                    exchange_rate: exchangeRate,
                    currency: requestedCurrency || plan.currency || 'MZN',
                    due_date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString(),
                    payment_method: paymentMethod,
                    billing_details: {
                        name: company.name,
                        address: company.address,
                        city: company.city,
                        nuit: company.cnpj,
                        original_currency: requestedCurrency,
                        original_amount: amount
                    }
                })
                .select()
                .single();

            if (invoiceError) throw invoiceError;
            invoice = invoiceData;
        }

        // 4. Send Invoice Email Immediately
        if (!isTest) {
            const nextBillingDate = new Date(new Date().setDate(new Date().getDate() + 30));

            const templateData = {
                invoiceNumber: invoice.invoice_number,
                issueDate: new Date(invoice.created_at).toLocaleDateString('pt-PT'),
                dueDate: new Date(invoice.due_date).toLocaleDateString('pt-PT'),
                nextBillingDate: nextBillingDate.toLocaleDateString('pt-PT'),
                transactionRef: invoice.id,
                customer: {
                    name: company.name,
                    address: company.address,
                    city: company.city,
                    nuit: company.cnpj
                },
                items: [
                    {
                        description: `Plano ${plan.name}`,
                        subtext: requestedCurrency && requestedCurrency !== 'MZN'
                            ? `Conversão: ${amount} ${requestedCurrency} @ ${exchangeRate.toFixed(2)} MZN/${requestedCurrency}`
                            : `Mensalidade`,
                        quantity: 1,
                        unitPrice: new Intl.NumberFormat(
                            requestedCurrency === 'USD' ? 'en-US' :
                                requestedCurrency === 'EUR' ? 'pt-PT' :
                                    requestedCurrency === 'BRL' ? 'pt-BR' :
                                        requestedCurrency === 'ZAR' ? 'en-ZA' : 'pt-MZ',
                            { style: 'currency', currency: requestedCurrency || 'MZN' }
                        ).format(amount),
                        amount: new Intl.NumberFormat(
                            requestedCurrency === 'USD' ? 'en-US' :
                                requestedCurrency === 'EUR' ? 'pt-PT' :
                                    requestedCurrency === 'BRL' ? 'pt-BR' :
                                        requestedCurrency === 'ZAR' ? 'en-ZA' : 'pt-MZ',
                            { style: 'currency', currency: requestedCurrency || 'MZN' }
                        ).format(amount)
                    }
                ],
                subtotal: new Intl.NumberFormat(
                    requestedCurrency === 'USD' ? 'en-US' :
                        requestedCurrency === 'EUR' ? 'pt-PT' :
                            requestedCurrency === 'BRL' ? 'pt-BR' :
                                requestedCurrency === 'ZAR' ? 'en-ZA' : 'pt-MZ',
                    { style: 'currency', currency: requestedCurrency || 'MZN' }
                ).format(amount),
                total: new Intl.NumberFormat(
                    requestedCurrency === 'USD' ? 'en-US' :
                        requestedCurrency === 'EUR' ? 'pt-PT' :
                            requestedCurrency === 'BRL' ? 'pt-BR' :
                                requestedCurrency === 'ZAR' ? 'en-ZA' : 'pt-MZ',
                    { style: 'currency', currency: requestedCurrency || 'MZN' }
                ).format(amount),
                logoUrl: 'https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/logo-red.png',
                qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`https://portacontrol.com/invoice/${invoice.id}`)}`
            };

            const invoiceHtml = invoiceTemplate(templateData);

            // Generate PDF for invoice
            let invoiceAttachments = [];
            try {
                const pdfResult = await supabase.functions.invoke('generate-pdf', {
                    body: {
                        html: invoiceHtml,
                        filename: `${invoice.invoice_number}.pdf`
                    }
                });

                if (pdfResult.data?.pdf) {
                    invoiceAttachments.push({
                        filename: `Fatura_${invoice.invoice_number}.pdf`,
                        content: pdfResult.data.pdf,
                        contentType: 'application/pdf'
                    });
                } else if (pdfResult.data?.fallback_html) {
                    invoiceAttachments.push({
                        filename: `Fatura_${invoice.invoice_number}.html`,
                        content: pdfResult.data.fallback_html,
                        contentType: 'text/html'
                    });
                }
            } catch (pdfErr) {
                console.error("Error generating PDF:", pdfErr);
            }

            // Send Invoice Email
            await supabase.functions.invoke('send-email', {
                body: {
                    to: customerEmail,
                    subject: `Fatura PortaControl - ${invoice.invoice_number}`,
                    html: invoiceHtml,
                    company_id: companyId,
                    skip_template: true,
                    attachments: invoiceAttachments
                }
            });

            // Send Welcome Email
            await supabase.functions.invoke('send-welcome-email', {
                body: {
                    companyId: companyId,
                    planId: planId
                }
            });
        }


        // 5. Determine Wallet ID
        let walletId = '';
        if (config.wallets && config.wallets[paymentMethod]) {
            walletId = config.wallets[paymentMethod];
        } else if (config.wallet_id) {
            walletId = config.wallet_id;
        }

        if (!walletId) {
            throw new Error(`Wallet ID not configured for ${paymentMethod}`);
        }

        // 6. Prepare Debito API Request
        const baseUrl = 'https://my.debito.co.mz/api'
        const headers = {
            'Authorization': `Bearer ${config.api_key}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }

        // Clean phone number to exactly 9 digits
        const cleanPhone = phoneNumber ? phoneNumber.replace(/\D/g, '').slice(-9) : '';
        const refDesc = invoice.invoice_number.slice(0, 20); // Limit to 20 chars

        let endpoint = ''
        let body = {}

        if (paymentMethod === 'mpesa') {
            endpoint = `/v1/wallets/${walletId}/c2b/mpesa`
            body = {
                amount: finalMznAmount,
                msisdn: cleanPhone,
                reference_description: refDesc
            }
        } else if (paymentMethod === 'emola') {
            endpoint = `/v1/wallets/${walletId}/c2b/emola`
            body = {
                amount: finalMznAmount,
                msisdn: cleanPhone,
                reference_description: refDesc
            }
        } else if (paymentMethod === 'card') {
            endpoint = `/v1/wallets/${walletId}/card-payment`
            const origin = req.headers.get('origin') || 'https://portacontrol.com'

            body = {
                amount: finalMznAmount,
                reference_description: refDesc,
                from_app: 'PortaControl',
                callback_url: 'https://cqhxonfryowaiicgwuac.supabase.co/functions/v1/payment-webhook',
                return_url: `${origin}/dashboard/billing?status=return`
            }
        } else {
            throw new Error('Invalid payment method')
        }


        // 7. Call Debito API
        console.log(`Calling Debito API: ${endpoint}`, body)

        const response = await fetch(`${baseUrl}${endpoint}`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(body)
        })

        const result = await response.json()
        console.log('Debito Response:', result)

        if (!response.ok) {
            const errorMessage = result.message || 'Payment initiation failed'
            const details = result.errors ? JSON.stringify(result.errors) : ''
            throw new Error(`${errorMessage} ${details}`)
        }

        // 8. Plan Activation Logic (AUTOMATIC ACTIVATION ON 200 RESPONSE)
        if (planId && companyId && !isTest) {
            console.log(`Activating plan ${planId} for company ${companyId} immediately (Initiation success)`);

            // Set any existing active plans to expired
            await supabase
                .from('company_plans')
                .update({ status: 'expired', expires_at: new Date().toISOString() })
                .eq('company_id', companyId)
                .eq('status', 'active');

            // Try to update existing 'pending' plan first
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30);

            const { data: updatedPlans, error: updateError } = await supabase
                .from('company_plans')
                .update({
                    status: 'active',
                    started_at: new Date().toISOString(),
                    expires_at: expiresAt.toISOString()
                })
                .eq('company_id', companyId)
                .eq('plan_id', planId)
                .eq('status', 'pending')
                .select();

            if (updateError || !updatedPlans || updatedPlans.length === 0) {
                // If no pending plan found, insert new active plan entry
                await supabase
                    .from('company_plans')
                    .insert({
                        company_id: companyId,
                        plan_id: planId,
                        status: 'active',
                        started_at: new Date().toISOString(),
                        expires_at: expiresAt.toISOString()
                    });
            }

            // For free plans, we can mark invoice as paid immediately. 
            // For paid plans, we keep it as pending until webhook confirms.
            if (plan.price === 0) {
                await supabase
                    .from('invoices')
                    .update({
                        status: 'paid',
                        paid_at: new Date().toISOString(),
                        payment_method: paymentMethod
                    })
                    .eq('id', invoice.id);
            }
        }

        // 9. Send Receipt Email Immediately ONLY IF FREE (Paid gets it via webhook)
        if (plan.price === 0 && planId && companyId && !isTest) {

            const receiptData = {
                invoiceNumber: invoice.invoice_number,
                paymentDate: new Date().toLocaleDateString('pt-PT'),
                customer: {
                    name: company.name,
                    address: company.address,
                    city: company.city,
                    nuit: company.cnpj
                },
                items: [
                    {
                        description: `Plano ${plan.name}`,
                        subtext: `Mensalidade Ativada`,
                        quantity: 1,
                        unitPrice: new Intl.NumberFormat(requestedCurrency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: requestedCurrency || 'MZN' }).format(amount),
                        amount: new Intl.NumberFormat(requestedCurrency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: requestedCurrency || 'MZN' }).format(amount)
                    }
                ],
                total: new Intl.NumberFormat(requestedCurrency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: requestedCurrency || 'MZN' }).format(amount),
                paymentMethod: paymentMethod === 'mpesa' ? 'M-Pesa' : paymentMethod === 'emola' ? 'eMola' : 'Cartão'
            };

            const receiptHtml = receiptTemplate(receiptData);

            // Generate PDF for receipt
            let receiptAttachments = [];
            try {
                const receiptPdfResult = await supabase.functions.invoke('generate-pdf', {
                    body: {
                        html: receiptHtml,
                        filename: `Recibo_${invoice.invoice_number}.pdf`
                    }
                });

                if (receiptPdfResult.data?.pdf) {
                    receiptAttachments.push({
                        filename: `Recibo_${invoice.invoice_number}.pdf`,
                        content: receiptPdfResult.data.pdf,
                        contentType: 'application/pdf'
                    })
                } else if (receiptPdfResult.data?.fallback_html) {
                    receiptAttachments.push({
                        filename: `Recibo_${invoice.invoice_number}.html`,
                        content: receiptPdfResult.data.fallback_html,
                        contentType: 'text/html'
                    })
                }
            } catch (receiptPdfErr) {
                console.error("Error generating receipt PDF:", receiptPdfErr);
            }

            // Send Receipt Email with PDF attachment
            await supabase.functions.invoke('send-email', {
                body: {
                    to: customerEmail,
                    subject: `Recibo PortaControl - ${invoice.invoice_number}`,
                    html: `<p>Segue em anexo o seu recibo de pagamento.</p><p>Obrigado pelo seu pagamento!</p>`,
                    company_id: companyId,
                    attachments: receiptAttachments
                }
            });
        }

        // 10. Return Success
        return new Response(
            JSON.stringify(result),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error) {
        console.error('Error processing payment:', error)
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400
            }
        )
    }
})
