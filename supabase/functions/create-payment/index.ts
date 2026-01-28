
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { invoiceTemplate, receiptTemplate, welcomeTemplate } from './templates.ts'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Max-Age': '86400',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { 
            status: 200,
            headers: corsHeaders 
        })
    }

    try {
        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const requestBody = await req.json();
        console.log('Received payment request:', requestBody);

        // Normalize fields - support both camelCase and snake_case
        const paymentMethod = (requestBody.paymentMethod || requestBody.payment_method || requestBody.method || '').toLowerCase().trim();
        const phoneNumber = (requestBody.phoneNumber || requestBody.phone_number || requestBody.phone || '').trim();
        const companyId = (requestBody.companyId || requestBody.company_id || '').trim();
        const planId = (requestBody.planId || requestBody.plan_id || '').trim();
        const currency = (requestBody.currency || '').trim();

        const {
            amount,
            mzn_amount,
            couponCode
        } = requestBody;

        const finalAmount = amount || requestBody.amount;
        const finalMznAmount = mzn_amount || requestBody.mzn_amount || finalAmount;
        const finalCouponCode = couponCode || requestBody.coupon_code || requestBody.coupon || '';

        console.log('Parsed values:', { 
            amount: finalAmount, 
            mzn_amount: finalMznAmount, 
            paymentMethod, 
            phoneNumber, 
            companyId, 
            planId, 
            currency,
            couponCode: finalCouponCode
        });

        // Check if test payment - skip JWT for tests
        const isTest = companyId === 'TEST_PAYMENT' || planId === 'TEST';
        
        if (!isTest) {
            // Verify JWT for real payments
            const authHeader = req.headers.get('Authorization');
            if (!authHeader) {
                return new Response(
                    JSON.stringify({
                        error: 'Unauthorized: Token de autenticação necessário para pagamentos reais.',
                        source: 'Supabase Authentication'
                    }),
                    {
                        status: 401,
                        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                    }
                );
            }

            const token = authHeader.replace('Bearer ', '');
            const authClient = createClient(
                Deno.env.get('SUPABASE_URL') ?? '',
                Deno.env.get('SUPABASE_ANON_KEY') ?? ''
            );
            
            const { data: { user }, error: authError } = await authClient.auth.getUser(token);
            
            if (authError || !user) {
                return new Response(
                    JSON.stringify({
                        error: 'Unauthorized: Token inválido ou expirado.',
                        source: 'Supabase Authentication'
                    }),
                    {
                        status: 401,
                        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                    }
                );
            }
        }

        const finalMznAmountCalc = finalMznAmount || finalAmount;
        const exchangeRate = finalMznAmount && finalAmount ? (finalMznAmount / finalAmount) : 1;
        let calculatedAmount = finalAmount;
        let calculatedMznAmount = finalMznAmountCalc;
        let discountDetails = null;

        // Coupon processing
        if (finalCouponCode) {
            console.log(`Validating coupon: ${finalCouponCode}`);
            const { data: coupon, error: couponError } = await supabase
                .from('coupons')
                .select('*')
                .eq('code', finalCouponCode.toUpperCase())
                .single();

            if (couponError || !coupon) {
                throw new Error('Cupom inválido');
            }

            if (!coupon.is_active) throw new Error('Cupom inativo');
            if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) throw new Error('Cupom expirado');
            if (coupon.max_uses && coupon.used_count >= coupon.max_uses) throw new Error('Limite de uso do cupom atingido');

            let discountValue = 0;
            if (coupon.discount_type === 'percentage') {
                discountValue = calculatedAmount * (coupon.discount_value / 100);
            } else {
                discountValue = coupon.discount_value;
            }

            calculatedAmount = Math.max(0, calculatedAmount - discountValue);
            calculatedMznAmount = Math.max(0, calculatedMznAmount * (calculatedAmount / (finalAmount || 1)));

            discountDetails = {
                code: coupon.code,
                type: coupon.discount_type,
                value: coupon.discount_value,
                amount_off: discountValue
            };

            await supabase.from('coupons').update({ used_count: coupon.used_count + 1 }).eq('id', coupon.id);
        }

        // Payment method is only required if calculated amount > 0 (after coupon discount)
        if (calculatedAmount > 0 && !paymentMethod) {
            throw new Error('Payment method is required');
        }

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

        // Only validate payment method config if amount > 0 (payment required)
        if (calculatedAmount > 0 && paymentMethod && !config.methods?.[paymentMethod]) {
            throw new Error(`Payment method "${paymentMethod}" is currently disabled. Available methods: ${Object.keys(config.methods || {}).join(', ')}`)
        }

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
            const { data: companyData } = await supabase.from('companies').select('*').eq('id', companyId).single();
            const { data: planData } = await supabase.from('plans').select('*').eq('id', planId).single();

            if (!companyData || !planData) {
                throw new Error('Company or Plan not found');
            }
            company = companyData;
            plan = planData;
            customerEmail = company.email;
        }

        // Create Invoice
        let invoice = null;
        if (isTest) {
            const timestamp = Date.now().toString();
            const lastDigits = timestamp.slice(-14);
            const testInvoiceNum = `TEST-${lastDigits}`;
            
            invoice = {
                id: '00000000-0000-0000-0000-000000000000',
                invoice_number: testInvoiceNum,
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
                    amount: calculatedAmount,
                    mzn_amount: calculatedMznAmount,
                    exchange_rate: exchangeRate,
                    currency: currency || plan.currency || 'MZN',
                    due_date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString(),
                    payment_method: paymentMethod,
                    billing_details: {
                        name: company.name,
                        address: company.address,
                        city: company.city,
                        nuit: company.cnpj,
                        original_currency: currency,
                        original_amount: finalAmount,
                        coupon: discountDetails
                    }
                })
                .select()
                .single();

            if (invoiceError) throw invoiceError;
            invoice = invoiceData;
        }

        // If final amount is 0 (100% coupon), activate plan directly without calling Debito API
        if (calculatedAmount <= 0 && !isTest) {
            console.log(`Final amount is 0 (after coupon), activating plan directly without payment API call`);
            
            // Activate plan directly
            if (planId && companyId) {
                await supabase
                    .from('company_plans')
                    .update({ status: 'expired', expires_at: new Date().toISOString() })
                    .eq('company_id', companyId)
                    .eq('status', 'active');

                const expiresAt = new Date();
                expiresAt.setDate(expiresAt.getDate() + 30);

                const { data: existingPlan } = await supabase
                    .from('company_plans')
                    .select('id')
                    .eq('company_id', companyId)
                    .eq('plan_id', planId)
                    .eq('status', 'pending')
                    .maybeSingle();

                if (existingPlan) {
                    await supabase
                        .from('company_plans')
                        .update({
                            status: 'active',
                            started_at: new Date().toISOString(),
                            expires_at: expiresAt.toISOString()
                        })
                        .eq('id', existingPlan.id);
                } else {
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

                // Update invoice status to paid
                if (invoice) {
                    await supabase
                        .from('invoices')
                        .update({
                            status: 'paid',
                            paid_at: new Date().toISOString(),
                            payment_method: 'coupon'
                        })
                        .eq('id', invoice.id);
                }
            }

            // Return success response
            return new Response(
                JSON.stringify({
                    success: true,
                    invoice_id: invoice?.id,
                    invoice_number: invoice?.invoice_number,
                    message: 'Plano ativado com cupom 100%',
                    status: 200
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Determine Wallet ID
        let walletId = '';
        if (config.wallets && config.wallets[paymentMethod]) {
            walletId = config.wallets[paymentMethod];
        } else if (config.wallet_id) {
            walletId = config.wallet_id;
        }

        if (!walletId && !isTest) {
            throw new Error(`Wallet ID not configured for ${paymentMethod}`);
        }

        // Prepare Debito API Request
        const baseUrl = 'https://my.debito.co.mz/api'
        let apiKey = (config.api_key || '').toString().trim();
        apiKey = apiKey.replace(/[\u200B-\u200D\uFEFF]/g, '');
        apiKey = apiKey.replace(/[\r\n\t]/g, '');
        
        const headers = {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }

        const cleanPhone = phoneNumber ? phoneNumber.replace(/\D/g, '').slice(-9) : '';
        
        // Create reference description - must be 1-20 characters
        let refDesc = '';
        if (isTest) {
            const timestamp = Date.now().toString();
            const lastDigits = timestamp.slice(-11);
            refDesc = `TEST${lastDigits}`; // 15 chars
        } else if (invoice?.invoice_number) {
            refDesc = String(invoice.invoice_number).trim();
        } else {
            const timestamp = Date.now().toString().slice(-11);
            refDesc = `PAY${timestamp}`; // 14 chars
        }
        
        refDesc = String(refDesc || '').trim().replace(/[\r\n\t\0]/g, '');
        
        if (refDesc.length === 0 || refDesc.length < 1) {
            refDesc = 'PAY123456789012';
        } else if (refDesc.length > 20) {
            refDesc = refDesc.substring(0, 20);
        }
        
        console.log(`Reference: "${refDesc}" (${refDesc.length} chars)`);

        let endpoint = ''
        let body: any = {}

        if (paymentMethod === 'mpesa') {
            endpoint = `/v1/wallets/${walletId}/c2b/mpesa`
            body = {
                amount: calculatedMznAmount,
                msisdn: cleanPhone,
                reference_description: refDesc
            }
        } else if (paymentMethod === 'emola') {
            endpoint = `/v1/wallets/${walletId}/c2b/emola`
            body = {
                amount: calculatedMznAmount,
                msisdn: cleanPhone,
                reference_description: refDesc
            }
        } else if (paymentMethod === 'card') {
            endpoint = `/v1/wallets/${walletId}/card-payment`
            const origin = req.headers.get('origin') || 'https://portacontrol.com'

            body = {
                amount: calculatedMznAmount,
                reference_description: refDesc,
                from_app: 'PortaControl',
                callback_url: 'https://cqhxonfryowaiicgwuac.supabase.co/functions/v1/payment-webhook',
                return_url: `${origin}/dashboard/billing?status=return`
            }
        } else {
            throw new Error(`Invalid payment method: ${paymentMethod}`)
        }

        // Ensure reference_description is valid
        body.reference_description = String(body.reference_description || 'PAY123456789012').trim();
        if (body.reference_description.length < 1) {
            body.reference_description = 'PAY123456789012';
        } else if (body.reference_description.length > 20) {
            body.reference_description = body.reference_description.substring(0, 20);
        }

        // Call Debito API
        console.log(`Calling Debito API: ${baseUrl}${endpoint}`, body)

        const response = await fetch(`${baseUrl}${endpoint}`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(body)
        })

        const responseText = await response.text();
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (e) {
            throw new Error(`Invalid response from Debito API: ${responseText.substring(0, 200)}`);
        }

        console.log('Debito Response:', result)

        if (!response.ok) {
            const errorMessage = result?.message || result?.error || 'Payment initiation failed';
            const details = result?.errors ? JSON.stringify(result.errors) : '';
            
            if (response.status === 401 || errorMessage.includes('JWT') || errorMessage.includes('Unauthorized')) {
                throw new Error(`Erro de autenticação na API do Debito (401): ${errorMessage}`);
            }
            
            if (errorMessage.includes('Transaction Reference') || errorMessage.includes('reference_description')) {
                throw new Error(`Erro de validação na API do Debito: ${errorMessage}. A referência deve ter entre 1 e 20 caracteres.`);
            }
            
            throw new Error(`${errorMessage} ${details}`)
        }

        // Plan Activation (for real payments only)
        if (planId && companyId && !isTest) {
            await supabase
                .from('company_plans')
                .update({ status: 'expired', expires_at: new Date().toISOString() })
                .eq('company_id', companyId)
                .eq('status', 'active');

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

            await supabase
                .from('invoices')
                .update({
                    status: 'paid',
                    paid_at: new Date().toISOString(),
                    payment_method: paymentMethod
                })
                .eq('id', invoice.id);
        }

        // Return Success
        const successResponse: any = {
            success: true,
            invoice_id: invoice?.id,
            invoice_number: invoice?.invoice_number,
        };

        if (paymentMethod === 'card' && result?.checkout_url) {
            successResponse.checkout_url = result.checkout_url;
        } else if (result?.transaction_id || result?.id || result?.reference) {
            successResponse.transaction_id = result.transaction_id || result.id || result.reference;
        }

        return new Response(
            JSON.stringify(successResponse),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error: any) {
        console.error('Error processing payment:', error);
        
        const errorMessage = error?.message || error?.toString() || 'Erro desconhecido';
        let errorSource = 'Supabase/Edge Function';
        
        if (errorMessage.includes('autenticação') || errorMessage.includes('401') || errorMessage.includes('JWT')) {
            errorSource = 'API do Debito - Autenticação';
        } else if (errorMessage.includes('Debito') || errorMessage.includes('debito')) {
            errorSource = 'API do Debito';
        } else if (errorMessage.includes('configuration') || errorMessage.includes('Config')) {
            errorSource = 'Configuração do Sistema';
        }
        
        const statusCode = errorMessage.includes('Unauthorized') || errorMessage.includes('401') ? 401 : 
                          errorMessage.includes('not found') || errorMessage.includes('missing') ? 404 :
                          errorMessage.includes('validation') || errorMessage.includes('Invalid') ? 400 : 500;
        
        return new Response(
            JSON.stringify({ 
                error: errorMessage,
                source: errorSource
            }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: statusCode
            }
        );
    }
})
