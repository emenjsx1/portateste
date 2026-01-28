
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Inline templates to avoid shared module issues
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

        const payload = await req.json()
        console.log('Received webhook payload:', payload)

        // The payload from Debito varies by method but usually includes reference_id and status
        const referenceId = payload.reference_id || payload.id;
        const status = payload.status;
        const transactionId = payload.transaction_id || payload.id;

        if (!referenceId) {
            console.error('No reference ID found in payload');
            return new Response(JSON.stringify({ error: 'No reference ID' }), { status: 400 });
        }

        // 1. Find the invoice
        const { data: invoice, error: invoiceError } = await supabase
            .from('invoices')
            .select('*, companies(*), plans(*)')
            .eq('invoice_number', referenceId)
            .maybeSingle();

        if (invoiceError || !invoice) {
            // Try searching by ID if reference_id is an UUID
            const { data: invoiceById } = await supabase
                .from('invoices')
                .select('*, companies(*), plans(*)')
                .eq('id', referenceId)
                .maybeSingle();

            if (!invoiceById) {
                console.error('Invoice not found:', referenceId);
                return new Response(JSON.stringify({ error: 'Invoice not found' }), { status: 404 });
            }
            // Use invoiceByid if found
        }

        const activeInvoice = invoice || (invoice as any);

        // 2. Process based on status
        if (status === 'success' || status === 'completed' || status === 'paid') {
            console.log('Payment successful for invoice:', activeInvoice.invoice_number);

            // Update invoice status
            await supabase
                .from('invoices')
                .update({
                    status: 'paid',
                    paid_at: new Date().toISOString(),
                    payment_method: payload.payment_method || activeInvoice.payment_method
                })
                .eq('id', activeInvoice.id);

            // Activate plan
            const companyId = activeInvoice.company_id;
            const planId = activeInvoice.plan_id;

            if (companyId && planId) {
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
            }

            // Send receipt email
            const customerEmail = activeInvoice.companies.email;
            if (customerEmail) {
                const receiptData = {
                    invoiceNumber: activeInvoice.invoice_number,
                    paymentDate: new Date().toLocaleDateString('pt-PT'),
                    customer: {
                        name: activeInvoice.companies.name,
                        address: activeInvoice.companies.address,
                        city: activeInvoice.companies.city,
                        nuit: activeInvoice.companies.cnpj
                    },
                    items: [
                        {
                            description: `Plano ${activeInvoice.plans.name}`,
                            subtext: `Mensalidade Ativada`,
                            quantity: 1,
                            unitPrice: new Intl.NumberFormat(activeInvoice.currency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: activeInvoice.currency || 'MZN' }).format(activeInvoice.amount),
                            amount: new Intl.NumberFormat(activeInvoice.currency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: activeInvoice.currency || 'MZN' }).format(activeInvoice.amount)
                        }
                    ],
                    total: new Intl.NumberFormat(activeInvoice.currency === 'USD' ? 'en-US' : 'pt-MZ', { style: 'currency', currency: activeInvoice.currency || 'MZN' }).format(activeInvoice.amount),
                    paymentMethod: activeInvoice.payment_method === 'mpesa' ? 'M-Pesa' : activeInvoice.payment_method === 'emola' ? 'eMola' : 'Cartão'
                };

                const receiptHtml = receiptTemplate(receiptData);

                // Generate PDF for receipt
                let receiptAttachments = [];
                try {
                    const receiptPdfResult = await supabase.functions.invoke('generate-pdf', {
                        body: {
                            html: receiptHtml,
                            filename: `Recibo_${activeInvoice.invoice_number}.pdf`
                        }
                    });

                    if (receiptPdfResult.data?.pdf) {
                        receiptAttachments.push({
                            filename: `Recibo_${activeInvoice.invoice_number}.pdf`,
                            content: receiptPdfResult.data.pdf,
                            contentType: 'application/pdf'
                        })
                    }
                } catch (pdfErr) {
                    console.error("Error generating receipt PDF:", pdfErr);
                }

                await supabase.functions.invoke('send-email', {
                    body: {
                        to: customerEmail,
                        subject: `PortaControl - Recibo de Pagamento ${activeInvoice.invoice_number}`,
                        html: receiptHtml,
                        company_id: companyId,
                        attachments: receiptAttachments
                    }
                });
            }
        } else if (status === 'failed' || status === 'expired' || status === 'cancelled') {
            console.log('Payment failed for invoice:', activeInvoice.invoice_number);
            await supabase
                .from('invoices')
                .update({ status: 'failed' })
                .eq('id', activeInvoice.id);
        }

        return new Response(JSON.stringify({ success: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        })

    } catch (error) {
        console.error('Error processing webhook:', error)
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        })
    }
})
