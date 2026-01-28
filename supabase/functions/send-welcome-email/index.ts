import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { welcomeTemplate, invoiceTemplate } from '../_shared/templates.ts'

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
        console.log("Supabase Client initialized. URL:", !!Deno.env.get('SUPABASE_URL'), "ServiceKey:", !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

        const requestBody = await req.json()
        const { companyId, planId } = requestBody

        // Fetch Company and Plan Details
        const { data: company } = await supabase.from('companies').select('*').eq('id', companyId).single();
        const { data: plan } = await supabase.from('plans').select('*').eq('id', planId).single();

        // Use provided userEmail or fallback to company email
        const targetEmail = requestBody.userEmail || company?.email;

        if (!company || !plan || !targetEmail) {
            console.error('Missing data:', { company: !!company, plan: !!plan, email: !!targetEmail });
            throw new Error('Company, Plan or Email target not found');
        }

        // Generate Welcome Email
        const welcomeData = {
            companyName: company.name,
            planName: plan.name,
            userEmail: targetEmail
        };

        const welcomeHtml = welcomeTemplate(welcomeData);

        // Try to find and attach the most recent invoice for this company
        let invoiceAttachments: any[] = [];
        try {
            const { data: recentInvoice } = await supabase
                .from('invoices')
                .select('*, plans:plan_id(*), companies:company_id(*)')
                .eq('company_id', companyId)
                .eq('plan_id', planId)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (recentInvoice && recentInvoice.plan_id && recentInvoice.company_id) {
                console.log('Found invoice to attach:', recentInvoice.id);
                
                // Fetch full invoice, company, and plan data for template
                const invoiceData = recentInvoice;
                const invoicePlan = invoiceData.plan_id as any;
                const invoiceCompany = invoiceData.company_id as any;

                // Extract billing details and currency (same logic as get-billing-document)
                const billingDetails = invoiceData.billing_details as any || {};
                const currency = invoiceData.currency || 'MZN';
                const locale = currency === 'USD' ? 'en-US' : currency === 'EUR' ? 'pt-PT' : currency === 'BRL' ? 'pt-BR' : currency === 'ZAR' ? 'en-ZA' : 'pt-MZ';

                const customerData = {
                    name: billingDetails.name || invoiceCompany.name,
                    address: billingDetails.address || invoiceCompany.address,
                    city: billingDetails.city || invoiceCompany.city,
                    nuit: billingDetails.nuit || invoiceCompany.cnpj
                };

                // Build invoice items
                const invoiceItems: any[] = [{
                    description: `Plano ${invoicePlan.name}`,
                    subtext: 'Mensalidade',
                    quantity: 1,
                    unitPrice: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoiceData.amount),
                    amount: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoiceData.amount)
                }];

                const issueDate = invoiceData.issued_at ? new Date(invoiceData.issued_at) : new Date(invoiceData.created_at);
                const dueDate = invoiceData.due_date ? new Date(invoiceData.due_date) : new Date(new Date(issueDate).setDate(issueDate.getDate() + 7));
                const nextBillingDate = new Date(new Date(issueDate).setDate(issueDate.getDate() + 30)).toLocaleDateString('pt-PT');
                const logoUrl = 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';
                // QR code URL that points to dashboard where user can download the invoice
                const appUrl = Deno.env.get('APP_URL') || 'https://app.portacontrol.com';
                const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${appUrl}/dashboard/settings?downloadInvoice=${invoiceData.id}&type=invoice`)}`;

                // Build template data for invoice
                const templateData = {
                    invoiceId: invoiceData.id,
                    invoiceNumber: invoiceData.invoice_number,
                    issueDate: issueDate.toLocaleDateString('pt-PT'),
                    dueDate: dueDate.toLocaleDateString('pt-PT'),
                    customer: customerData,
                    items: invoiceItems,
                    subtotal: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoiceData.amount),
                    total: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(invoiceData.amount),
                    logoUrl: logoUrl,
                    nextBillingDate: nextBillingDate,
                    transactionRef: invoiceData.id,
                    qrCodeUrl: qrCodeUrl
                };

                const invoiceHtml = invoiceTemplate(templateData);

                // Generate PDF using generate-pdf directly (same as create-payment and payment-webhook)
                const pdfResult = await supabase.functions.invoke('generate-pdf', {
                    headers: {
                        Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                        apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
                    },
                    body: {
                        type: 'invoice',
                        data: templateData,
                        filename: `Fatura_${invoiceData.invoice_number}.pdf`
                    }
                });

                if (pdfResult.data?.pdf) {
                    invoiceAttachments.push({
                        filename: `Fatura_${invoiceData.invoice_number}.pdf`,
                        content: pdfResult.data.pdf,
                        contentType: 'application/pdf'
                    });
                    console.log('Invoice PDF attached to welcome email');
                } else if (pdfResult.data?.fallback_html || invoiceHtml) {
                    // Fallback to HTML if PDF generation fails
                    invoiceAttachments.push({
                        filename: `Fatura_${invoiceData.invoice_number}.html`,
                        content: pdfResult.data?.fallback_html || invoiceHtml,
                        contentType: 'text/html'
                    });
                    console.log('Invoice HTML attached to welcome email (PDF unavailable)');
                } else {
                    console.warn('Invoice PDF/HTML generation returned no data');
                }
            } else {
                console.log('No invoice found to attach to welcome email');
            }
        } catch (invoiceErr) {
            console.error('Error attaching invoice to welcome email:', invoiceErr);
            // Continue with welcome email even if invoice attachment fails
        }

        // Send Welcome Email (will use global SMTP if company doesn't have one configured)
        const welcomeEmailResult = await supabase.functions.invoke('send-email', {
            headers: {
                Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
            },
            body: {
                to: targetEmail,
                subject: 'Bem-vindo ao PortaControl! 🎉',
                html: welcomeHtml,
                company_id: companyId, // Pass company_id so send-email can use global SMTP if no company SMTP
                skip_template: true,
                attachments: invoiceAttachments.length > 0 ? invoiceAttachments : undefined
            }
        });

        console.log('Welcome email sent:', welcomeEmailResult);

        return new Response(
            JSON.stringify({ success: true, message: 'Welcome email sent' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error) {
        console.error('Error sending welcome email:', error)
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400
            }
        )
    }
})
