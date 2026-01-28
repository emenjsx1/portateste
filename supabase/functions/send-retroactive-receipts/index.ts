import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { receiptTemplate } from '../_shared/templates.ts'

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

        const body = await req.json().catch(() => ({}));
        const testEmail = body.testEmail; // Optional: if provided, only send to this email
        const sendAll = !testEmail; // If no test email, send to all

        console.log(`Starting retroactive receipts sending. Test email: ${testEmail || 'none (sending all)'}`);

        // Fetch all paid invoices
        const { data: allInvoices, error: allInvoicesError } = await supabase
            .from('invoices')
            .select('*')
            .eq('status', 'paid')
            .order('created_at', { ascending: false });

        if (allInvoicesError) {
            throw allInvoicesError;
        }

        if (!allInvoices || allInvoices.length === 0) {
            return new Response(
                JSON.stringify({ message: 'No paid invoices found', count: 0 }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Filter invoices to only those with active plans
        const { data: companyPlans } = await supabase
            .from('company_plans')
            .select('company_id, status')
            .eq('status', 'active')
            .in('company_id', [...new Set(allInvoices.map(inv => inv.company_id))]);

        const activeCompanyIds = new Set((companyPlans || []).map(cp => cp.company_id));
        const invoices = allInvoices.filter(inv => activeCompanyIds.has(inv.company_id));

        // Fetch companies and plans
        const companyIds = [...new Set(invoices.map(inv => inv.company_id))];
        const planIds = [...new Set(invoices.map(inv => inv.plan_id))];

        const { data: companies } = await supabase
            .from('companies')
            .select('*')
            .in('id', companyIds);

        const { data: plans } = await supabase
            .from('plans')
            .select('*')
            .in('id', planIds);

        const companiesMap = new Map((companies || []).map(c => [c.id, c]));
        const plansMap = new Map((plans || []).map(p => [p.id, p]));

        // Attach companies and plans to invoices
        const invoicesWithData = invoices.map(inv => ({
            ...inv,
            companies: companiesMap.get(inv.company_id),
            plans: plansMap.get(inv.plan_id)
        }));

        if (!invoicesWithData || invoicesWithData.length === 0) {
            return new Response(
                JSON.stringify({ message: 'No paid invoices with active plans found', count: 0 }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        console.log(`Found ${invoicesWithData.length} invoices to process`);

        const results = [];
        const errors = [];

        for (const invoice of invoicesWithData) {
            try {
                const company = invoice.companies;
                const plan = invoice.plans;

                if (!company || !plan || !company.email) {
                    console.log(`Skipping invoice ${invoice.invoice_number}: missing company, plan, or email`);
                    continue;
                }

                // Filter by test email if provided
                if (testEmail && company.email !== testEmail) {
                    continue;
                }

                console.log(`Processing invoice ${invoice.invoice_number} for ${company.email}`);

                // Extract billing details
                const billingDetails = invoice.billing_details as any || {};
                const currency = invoice.currency || 'MZN';
                const discountDetails = billingDetails.coupon || null;
                const originalAmount = billingDetails.original_amount || invoice.amount;

                // Determine locale
                let locale = 'pt-MZ';
                if (currency === 'USD') locale = 'en-US';
                else if (currency === 'EUR') locale = 'pt-PT';
                else if (currency === 'BRL') locale = 'pt-BR';
                else if (currency === 'ZAR') locale = 'en-ZA';

                const customerData = {
                    name: billingDetails.name || company.name,
                    address: billingDetails.address || company.address,
                    city: billingDetails.city || company.city,
                    nuit: billingDetails.nuit || company.cnpj
                };

                // Build items array
                const invoiceItems: any[] = [
                    {
                        description: `Plano ${plan.name}`,
                        subtext: discountDetails ? 'Mensalidade (com desconto)' : 'Mensalidade Ativada',
                        quantity: 1,
                        unitPrice: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoice.amount),
                        amount: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoice.amount)
                    }
                ];

                const nextBillingDate = invoice.paid_at 
                    ? new Date(new Date(invoice.paid_at).setDate(new Date(invoice.paid_at).getDate() + 30)).toLocaleDateString('pt-PT')
                    : null;

                const appUrl = Deno.env.get('APP_URL') || 'https://app.portacontrol.com';
                const receiptData = {
                    invoiceId: invoice.id,
                    invoiceNumber: invoice.invoice_number,
                    paymentDate: new Date(invoice.paid_at || invoice.updated_at).toLocaleDateString('pt-PT'),
                    customer: customerData,
                    items: invoiceItems,
                    total: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoice.amount),
                    subtotal: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoice.amount),
                    paymentMethod: invoice.payment_method === 'mpesa' ? 'M-Pesa' : invoice.payment_method === 'emola' ? 'eMola' : invoice.payment_method === 'card' ? 'Cartão' : 'M-Pesa / Cartão',
                    logoUrl: 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png',
                    nextBillingDate: nextBillingDate,
                    transactionRef: invoice.id,
                    qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${appUrl}/dashboard/settings?downloadInvoice=${invoice.id}&type=receipt`)}`
                };

                const receiptHtml = receiptTemplate(receiptData);

                // Generate PDF
                let receiptAttachments = [];
                try {
                    const receiptPdfResult = await supabase.functions.invoke('generate-pdf', {
                        headers: {
                            Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                            apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
                        },
                        body: {
                            type: 'receipt',
                            data: receiptData,
                            filename: `Recibo_${invoice.invoice_number}.pdf`
                        }
                    });

                    if (receiptPdfResult.data?.pdf) {
                        receiptAttachments.push({
                            filename: `Recibo_${invoice.invoice_number}.pdf`,
                            content: receiptPdfResult.data.pdf,
                            contentType: 'application/pdf'
                        });
                    } else {
                        // Convert HTML to base64
                        const htmlBase64 = btoa(unescape(encodeURIComponent(receiptHtml)));
                        receiptAttachments.push({
                            filename: `Recibo_${invoice.invoice_number}.html`,
                            content: htmlBase64,
                            contentType: 'text/html'
                        });
                    }
                } catch (pdfErr) {
                    console.error(`Error generating PDF for ${invoice.invoice_number}:`, pdfErr);
                    // Convert HTML to base64
                    const htmlBase64 = btoa(unescape(encodeURIComponent(receiptHtml)));
                    receiptAttachments.push({
                        filename: `Recibo_${invoice.invoice_number}.html`,
                        content: htmlBase64,
                        contentType: 'text/html'
                    });
                }

                // Send email with receipt
                const emailHtml = `<p>Desculpa, tens aí o teu recibo, ok?</p><p>Segue em anexo o teu recibo de pagamento.</p><p>Obrigado pelo teu pagamento!</p>`;

                await supabase.functions.invoke('send-email', {
                    headers: {
                        Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                        apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
                    },
                    body: {
                        to: company.email,
                        subject: `Recibo PortaControl - ${invoice.invoice_number}`,
                        html: emailHtml,
                        company_id: invoice.company_id,
                        skip_template: true,
                        attachments: receiptAttachments
                    }
                });

                results.push({
                    invoice_number: invoice.invoice_number,
                    email: company.email,
                    status: 'sent'
                });

                console.log(`Receipt sent successfully to ${company.email} for invoice ${invoice.invoice_number}`);

            } catch (invoiceError: any) {
                console.error(`Error processing invoice ${invoice.invoice_number}:`, invoiceError);
                errors.push({
                    invoice_number: invoice.invoice_number,
                    error: invoiceError.message
                });
            }
        }

        return new Response(
            JSON.stringify({
                message: 'Receipts sent',
                sent: results.length,
                errors: errors.length,
                results: results,
                errors_detail: errors
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error: any) {
        console.error('Error sending retroactive receipts:', error);
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400
            }
        );
    }
})

