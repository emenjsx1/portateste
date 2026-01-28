import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { invoiceTemplate, receiptTemplate } from '../_shared/templates.ts'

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
        const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Validate JWT manually (since verify_jwt is false, we do it manually)
        const authHeader = req.headers.get('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return new Response(
                JSON.stringify({ error: 'Missing or invalid authorization header' }),
                { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        const token = authHeader.replace('Bearer ', '');
        
        // Read body first (before validating JWT) to get invoiceId if POST request
        let invoiceId = '';
        let type = 'invoice';

        if (req.method === 'GET') {
            const url = new URL(req.url);
            invoiceId = url.searchParams.get('id') || '';
            type = url.searchParams.get('type') || 'invoice';
        } else {
            const body = await req.json();
            invoiceId = body.invoiceId;
            type = body.type || 'invoice';
        }

        // Validate JWT using anon key client
        const anonClient = createClient(supabaseUrl, supabaseAnonKey);
        const { data: { user }, error: authError } = await anonClient.auth.getUser(token);
        
        if (authError || !user) {
            console.error('JWT validation failed:', authError);
            return new Response(
                JSON.stringify({ error: 'Invalid or expired token' }),
                { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        if (!invoiceId) {
            throw new Error('Invoice ID is required');
        }

        // 0. Get user's company_id for security validation
        const { data: profile } = await supabase
            .from('profiles')
            .select('company_id')
            .eq('id', user.id)
            .maybeSingle();

        if (!profile || !profile.company_id) {
            return new Response(
                JSON.stringify({ error: 'User not associated with a company' }),
                { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // 1. Fetch Invoice
        let { data: invoice, error: invoiceError } = await supabase
            .from('invoices')
            .select('*')
            .eq('id', invoiceId)
            .eq('company_id', profile.company_id)  // Security: Only fetch invoices from user's company
            .maybeSingle();

        // Fallback: If not found by ID, maybe the ID provided is a payment_request_id
        if (!invoice && !invoiceError) {
            console.log('Invoice not found by ID, trying by payment_request_id:', invoiceId);
            const { data: fallbackInvoice, error: fallbackError } = await supabase
                .from('invoices')
                .select('*')
                .eq('payment_request_id', invoiceId)
                .eq('company_id', profile.company_id)  // Security: Only fetch invoices from user's company
                .maybeSingle();

            if (fallbackInvoice) {
                invoice = fallbackInvoice;
            } else if (fallbackError) {
                invoiceError = fallbackError;
            }
        }

        // Security: Verify invoice belongs to user's company
        if (!invoice) {
            return new Response(
                JSON.stringify({ error: 'Invoice not found or access denied' }),
                { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        if (invoice.company_id !== profile.company_id) {
            return new Response(
                JSON.stringify({ error: 'Access denied: Invoice does not belong to your company' }),
                { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        if (invoiceError || !invoice) {
            throw new Error(invoiceError?.message || 'Invoice not found');
        }

        // 2. Fetch Company & Plan
        const { data: company } = await supabase.from('companies').select('*').eq('id', invoice.company_id).single();
        const { data: plan } = await supabase.from('plans').select('*').eq('id', invoice.plan_id).single();

        if (!company || !plan) {
            throw new Error('Company or Plan not found');
        }

        // 3. Extract billing details and currency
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

        // Calculate subtotal (original amount) and total (final amount after discount)
        const subtotal = originalAmount;
        const total = invoice.amount;

        // Use updated logo URL
        const logoUrl = 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';
        // QR code URL that points to dashboard where user can download the document
        const appUrl = Deno.env.get('APP_URL') || 'https://app.portacontrol.com';
        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${appUrl}/dashboard/settings?downloadInvoice=${invoice.id}&type=${type}`)}`;

        // 4. Generate HTML and prepare template data
        let templateData: any;
        let html = '';
        let filename = '';

        if (type === 'receipt') {
            if (invoice.status !== 'paid') {
                throw new Error('Receipt only available for paid invoices');
            }

            // Calculate next billing date (30 days from payment)
            const nextBillingDate = invoice.paid_at 
                ? new Date(new Date(invoice.paid_at).setDate(new Date(invoice.paid_at).getDate() + 30)).toLocaleDateString('pt-PT')
                : null;

            templateData = {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoice_number,
                paymentDate: new Date(invoice.paid_at || invoice.updated_at).toLocaleDateString('pt-PT'),
                customer: customerData,
                items: invoiceItems.map(item => ({
                    ...item,
                    // Ensure values are formatted as strings for template
                    unitPrice: typeof item.unitPrice === 'string' ? item.unitPrice : new Intl.NumberFormat(locale, { style: 'currency', currency }).format(item.unitPrice),
                    amount: typeof item.amount === 'string' ? item.amount : new Intl.NumberFormat(locale, { style: 'currency', currency }).format(item.amount)
                })),
                total: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(total),
                paymentMethod: invoice.payment_method || 'M-Pesa / Cartão',
                logoUrl: logoUrl,
                nextBillingDate: nextBillingDate,
                transactionRef: invoice.id,
                qrCodeUrl: qrCodeUrl
            };
            html = receiptTemplate(templateData);
            filename = `Recibo_${invoice.invoice_number}.pdf`;
        } else {
            // Invoice
            const issueDate = invoice.issued_at ? new Date(invoice.issued_at) : new Date(invoice.created_at);
            const dueDate = invoice.due_date ? new Date(invoice.due_date) : new Date(new Date(issueDate).setDate(issueDate.getDate() + 7));
            const nextBillingDate = new Date(new Date(issueDate).setDate(issueDate.getDate() + 30)).toLocaleDateString('pt-PT');

            templateData = {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoice_number,
                issueDate: issueDate.toLocaleDateString('pt-PT'),
                dueDate: dueDate.toLocaleDateString('pt-PT'),
                customer: customerData,
                items: invoiceItems.map(item => ({
                    ...item,
                    // Ensure values are formatted as strings for template
                    unitPrice: typeof item.unitPrice === 'string' ? item.unitPrice : new Intl.NumberFormat(locale, { style: 'currency', currency }).format(item.unitPrice),
                    amount: typeof item.amount === 'string' ? item.amount : new Intl.NumberFormat(locale, { style: 'currency', currency }).format(item.amount)
                })),
                subtotal: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(subtotal),
                total: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(total),
                logoUrl: logoUrl,
                nextBillingDate: nextBillingDate,
                transactionRef: invoice.id,
                qrCodeUrl: qrCodeUrl
            };
            html = invoiceTemplate(templateData);
            filename = `Fatura_${invoice.invoice_number}.pdf`;
        }

        // 5. Generate PDF using the same template data
        console.log('Calling generate-pdf with type:', type, 'and filename:', filename);
        const actualPdfResult = await supabase.functions.invoke('generate-pdf', {
            body: {
                type: type,
                data: {
                    ...templateData,
                    // Ensure generate-pdf receives properly formatted values
                    subtotal: type === 'receipt' ? templateData.total : templateData.subtotal
                },
                filename: filename
            }
        });

        console.log('generate-pdf response:', {
            hasError: !!actualPdfResult.error,
            hasData: !!actualPdfResult.data,
            hasPdf: !!(actualPdfResult.data?.pdf),
            errorMessage: actualPdfResult.error?.message
        });

        if (actualPdfResult.error) {
            console.error('Error from generate-pdf:', actualPdfResult.error);
            throw new Error(actualPdfResult.error.message || 'Failed to generate PDF');
        }

        if (!actualPdfResult.data) {
            console.error('No data returned from generate-pdf');
            throw new Error('PDF generation returned no data');
        }

        // Check if generation was successful
        if (actualPdfResult.data.success === false) {
            console.error('PDF generation failed:', actualPdfResult.data.error);
            
            // If HTML fallback is available, return it as success (not error)
            if (actualPdfResult.data.fallback_html) {
                console.log('Using fallback HTML from generate-pdf (iLovePDF API unavailable)');
                
                // Return HTML fallback as success response
                return new Response(
                    JSON.stringify({
                        success: true,
                        fallback_html: actualPdfResult.data.fallback_html,
                        filename: filename.replace('.pdf', '.html'),
                        html_available: true,
                        message: 'PDF não disponível, retornando HTML como alternativa'
                    }),
                    { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
                );
            }
            
            // If no fallback HTML, throw error
            throw new Error(actualPdfResult.data.error || 'PDF generation failed');
        }

        if (!actualPdfResult.data.pdf) {
            console.error('No PDF data in response:', JSON.stringify(actualPdfResult.data).substring(0, 500));
            
            // Check if HTML fallback is available
            if (actualPdfResult.data.fallback_html) {
                console.log('No PDF but HTML available, returning HTML fallback');
                return new Response(
                    JSON.stringify({
                        success: true,
                        fallback_html: actualPdfResult.data.fallback_html,
                        filename: filename.replace('.pdf', '.html'),
                        html_available: true
                    }),
                    { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
                );
            }
            
            throw new Error('PDF generation returned no PDF data');
        }

        // 5. If GET request, return as PDF download
        if (req.method === 'GET') {
            try {
                const pdfBase64 = actualPdfResult.data.pdf;
                // Convert base64 to bytes more safely
                const binaryString = atob(pdfBase64);
                const pdfBytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    pdfBytes[i] = binaryString.charCodeAt(i);
                }
                return new Response(pdfBytes, {
                    headers: {
                        ...corsHeaders,
                        'Content-Type': 'application/pdf',
                        'Content-Disposition': `attachment; filename="${filename}"`
                    }
                });
            } catch (decodeError: any) {
                console.error('Error decoding PDF:', decodeError);
                throw new Error(`Failed to decode PDF: ${decodeError.message}`);
            }
        }

        // 6. Return JSON for app
        return new Response(
            JSON.stringify({
                pdf: actualPdfResult.data.pdf,
                filename,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )

    } catch (error) {
        console.error('Error generating document:', error)
        return new Response(
            JSON.stringify({ error: error.message }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
        )
    }
})
