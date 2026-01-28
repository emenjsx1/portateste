import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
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
        const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
        const supabase = createClient(supabaseUrl, supabaseKey);

        const body = await req.json()
        console.log('Received Webhook Payload:', JSON.stringify(body, null, 2))

        const status = body.status || 'success';

        if (status !== 'success' && status !== 'paid') {
            console.log('Payment not successful, skipping updates');
            return new Response(JSON.stringify({ received: true, status: 'ignored' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        const companyId = body.metadata?.company_id || body.company_id;
        const invoiceId = body.metadata?.invoice_id;
        const planId = body.metadata?.plan_id;

        if (!invoiceId) {
            console.error('No invoice_id found in webhook payload');
            return new Response(JSON.stringify({ error: 'Invoice ID missing' }), { status: 400 });
        }

        // 1. Update Invoice to PAID
        const { data: invoice, error: invoiceError } = await supabase
            .from('invoices')
            .update({
                status: 'paid',
                paid_at: new Date().toISOString(),
                payment_method: body.method || 'M-Pesa'
            })
            .eq('id', invoiceId)
            .select()
            .single();

        if (invoiceError) {
            console.error('Error updating invoice:', invoiceError);
            throw invoiceError;
        }

        // 2. Automate Plan Activation
        if (planId && companyId) {
            console.log(`Activating plan ${planId} for company ${companyId}`);

            // Set any existing active plans to expired
            await supabase
                .from('company_plans')
                .update({ status: 'expired', expires_at: new Date().toISOString() })
                .eq('company_id', companyId)
                .eq('status', 'active');

            // Insert new active plan entry
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30);

            // Try to update existing 'pending' plan first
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
                const { error: insertError } = await supabase
                    .from('company_plans')
                    .insert({
                        company_id: companyId,
                        plan_id: planId,
                        status: 'active',
                        started_at: new Date().toISOString(),
                        expires_at: expiresAt.toISOString()
                    });
                if (insertError) {
                    console.error('Error inserting plan:', insertError);
                } else {
                    console.log('Plan activated successfully (Inserted)');
                }
            } else {
                console.log('Plan activated successfully (Updated pending)');
            }
        }

        // 3. Fetch Details for Receipt
        const { data: company } = await supabase.from('companies').select('*').eq('id', companyId).single();
        const { data: plan } = await supabase.from('plans').select('*').eq('id', invoice.plan_id).single();

        if (!company || !plan) {
            throw new Error('Company or Plan not found for receipting');
        }

        const customerEmail = company.email;
        if (!customerEmail) {
            throw new Error('Company email not found for receipting');
        }

        // 3. Extract billing details and currency (same as get-billing-document)
        const billingDetails = invoice.billing_details as any || {};
        const currency = invoice.currency || 'MZN';
        const discountDetails = billingDetails.coupon || null;
        const originalAmount = billingDetails.original_amount || invoice.amount;
        const originalCurrency = billingDetails.original_currency || currency;

        // Determine locale based on currency
        let locale = 'pt-MZ';
        if (currency === 'USD') locale = 'en-US';
        else if (currency === 'EUR') locale = 'pt-PT';
        else if (currency === 'BRL') locale = 'pt-BR';
        else if (currency === 'ZAR') locale = 'en-ZA';

        // Use billing_details if available, otherwise use company data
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
                subtext: originalCurrency && originalCurrency !== currency
                    ? `Conversão: ${originalAmount} ${originalCurrency}`
                    : `Mensalidade`,
                quantity: 1,
                unitPrice: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(originalAmount),
                amount: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(originalAmount)
            }
        ];

        // Add discount item if exists
        if (discountDetails && discountDetails.amount_off) {
            invoiceItems.push({
                description: `Desconto (Cupom: ${discountDetails.code})`,
                subtext: discountDetails.type === 'percentage' ? `${discountDetails.value}% OFF` : 'Desconto Fixo',
                quantity: 1,
                unitPrice: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(-discountDetails.amount_off),
                amount: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(-discountDetails.amount_off)
            });
        }

        // Calculate total (final amount after discount)
        const total = invoice.amount;

        // Use updated logo URL
        const logoUrl = 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';
        // QR code URL that points to dashboard where user can download the receipt
        const appUrl = Deno.env.get('APP_URL') || 'https://app.portacontrol.com';
        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${appUrl}/dashboard/settings?downloadInvoice=${invoice.id}&type=receipt`)}`;

        // Calculate next billing date (30 days from payment)
        const nextBillingDate = invoice.paid_at 
            ? new Date(new Date(invoice.paid_at).setDate(new Date(invoice.paid_at).getDate() + 30)).toLocaleDateString('pt-PT')
            : null;

        // Generate Receipt template data (consistent with get-billing-document)
        const templateData = {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoice_number,
            paymentDate: new Date(invoice.paid_at || invoice.updated_at).toLocaleDateString('pt-PT'),
            customer: customerData,
            items: invoiceItems,
            total: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(total),
            paymentMethod: body.method || invoice.payment_method || 'M-Pesa / Cartão',
            logoUrl: logoUrl,
            nextBillingDate: nextBillingDate,
            transactionRef: invoice.id,
            qrCodeUrl: qrCodeUrl
        };

        const receiptHtml = receiptTemplate(templateData);

        // Generate PDF for receipt using the same template data
        let receiptAttachments = [];
        try {
            console.log('Invoking generate-pdf for receipt...');
            const pdfResult = await supabase.functions.invoke('generate-pdf', {
                body: {
                    type: 'receipt',
                    data: {
                        ...templateData,
                        subtotal: templateData.total // generate-pdf expects subtotal
                    },
                    filename: `Recibo_${invoice.invoice_number}.pdf`
                }
            });

            if (pdfResult.data?.pdf) {
                console.log('PDF generated successfully for receipt');
                receiptAttachments.push({
                    filename: `Recibo_${invoice.invoice_number}.pdf`,
                    content: pdfResult.data.pdf,
                    contentType: 'application/pdf'
                });
            } else {
                console.warn('PDF generation returned no data, using HTML fallback');
                receiptAttachments.push({
                    filename: `Recibo_${invoice.invoice_number}.html`,
                    content: receiptHtml,
                    contentType: 'text/html'
                });
            }
        } catch (e) {
            console.error("Error generating receipt PDF:", e);
            // Fallback to HTML attachment
            receiptAttachments.push({
                filename: `Recibo_${invoice.invoice_number}.html`,
                content: receiptHtml,
                contentType: 'text/html'
            });
        }

        // 4. Send Receipt Email with Attachment
        await supabase.functions.invoke('send-email', {
            body: {
                to: customerEmail,
                subject: `Recibo de Pagamento PortaControl - ${invoice.invoice_number}`,
                html: receiptHtml,
                company_id: companyId,
                skip_template: true,
                attachments: receiptAttachments
            }
        });

        // 5. Send Welcome Email (only on first payment activation)
        try {
            console.log('Sending welcome email...');
            const welcomeResult = await supabase.functions.invoke('send-welcome-email', {
                body: {
                    companyId: companyId,
                    planId: planId || invoice.plan_id,
                    userEmail: customerEmail
                }
            });
            if (welcomeResult.data?.error) {
                console.error("Welcome email returned error:", welcomeResult.data.error);
            } else {
                console.log("Welcome email sent successfully");
            }
        } catch (welcomeErr) {
            console.error("Error invoking send-welcome-email:", welcomeErr);
        }

        // 6. Notify Global Admin
        const { data: systemSettings } = await supabase
            .from('system_settings')
            .select('value')
            .eq('key', 'smtp_config')
            .maybeSingle();

        const ownerEmail = (systemSettings?.value as any)?.from_email || 'info@portacontrol.com';

        await supabase.functions.invoke('send-email', {
            body: {
                to: ownerEmail,
                subject: `[PortaControl] Novo Pagamento: ${company.name}`,
                html: `
                    <h2>Novo Pagamento Confirmado</h2>
                    <p><strong>Empresa:</strong> ${company.name}</p>
                    <p><strong>Plano:</strong> ${plan.name}</p>
                    <p><strong>Valor:</strong> ${templateData.total}</p>
                    <p><strong>Fatura:</strong> ${invoice.invoice_number}</p>
                    <p><strong>Data:</strong> ${new Date().toLocaleString('pt-PT')}</p>
                `,
                company_id: companyId,
                skip_template: true
            }
        });

        return new Response(
            JSON.stringify({ success: true, invoice: invoice.invoice_number }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error) {
        console.error('Error processing webhook:', error)
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400
            }
        )
    }
})
