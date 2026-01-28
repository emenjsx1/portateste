import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { invoiceTemplate, receiptTemplate, welcomeTemplate } from '../_shared/templates.ts'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders })
    }

    try {
        const { email, companyName, planName } = await req.json()

        if (!email) throw new Error('Email is required')

        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)

        console.log(`Starting email test for ${email}...`)
        const results = {} as any

        // 1. Send Welcome Email
        console.log('Sending Welcome Email...')
        const welcomeData = {
            companyName: companyName || 'Empresa Teste',
            planName: planName || 'Plano Profissional',
            userEmail: email
        }
        const welcomeHtml = welcomeTemplate(welcomeData)

        const welcomeResult = await supabase.functions.invoke('send-email', {
            body: {
                to: email,
                subject: 'Bem-vindo ao PortaControl! (Teste)',
                html: welcomeHtml,
                skip_template: true
            }
        })
        results['welcome'] = welcomeResult.data

        // 2. Mock Invoice Data
        const invoiceData = {
            invoiceId: 'test-invoice-id',
            invoiceNumber: 'INV-TEST-001',
            issueDate: new Date().toLocaleDateString('pt-PT'),
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('pt-PT'),
            customer: {
                name: companyName || 'Empresa Teste',
                address: 'Rua de Teste, 123',
                city: 'Maputo',
                nuit: '123456789'
            },
            items: [
                { description: `Plano ${planName || 'Profissional'}`, quantity: 1, unitPrice: '2.500,00 MT', amount: '2.500,00 MT', subtext: 'Mensalidade' }
            ],
            subtotal: '2.500,00 MT',
            total: '2.500,00 MT',
            logoUrl: 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/logo-docs.png',
            nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('pt-PT'),
            transactionRef: 'MPESA-TEST-123',
            qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TESTE'
        }

        const invoiceHtml = invoiceTemplate(invoiceData)

        // 3. Generate Invoice PDF
        console.log('Generating Invoice PDF...')
        const invoicePdf = await supabase.functions.invoke('generate-pdf', {
            body: {
                type: 'invoice',
                data: invoiceData,
                filename: 'fatura_teste.pdf'
            }
        })

        const invoiceAttachments = []
        if (invoicePdf.data?.pdf) {
            invoiceAttachments.push({
                filename: 'Fatura_Teste.pdf',
                content: invoicePdf.data.pdf,
                contentType: 'application/pdf'
            })
        } else if (invoicePdf.data?.fallback_html) {
            console.log('Using fallback HTML for Invoice')
            invoiceAttachments.push({
                filename: 'Fatura_Teste.html',
                content: invoicePdf.data.fallback_html,
                contentType: 'text/html'
            })
        }

        // 4. Send Invoice Email with PDF
        console.log('Sending Invoice Email...')
        const invoiceResult = await supabase.functions.invoke('send-email', {
            body: {
                to: email,
                subject: 'Fatura de Teste - PortaControl',
                html: '<p>Esta é uma fatura de teste gerada pelo sistema.</p><p>A fatura segue em anexo.</p>',
                attachments: invoiceAttachments,
                skip_template: true
            }
        })
        results['invoice'] = invoiceResult.data

        // 5. Mock Receipt Data
        const receiptData = {
            ...invoiceData,
            paymentDate: new Date().toLocaleDateString('pt-PT'),
            paymentMethod: 'M-Pesa / Cartão'
        }

        const receiptHtml = receiptTemplate(receiptData)

        // 6. Generate Receipt PDF
        console.log('Generating Receipt PDF...')
        const receiptPdf = await supabase.functions.invoke('generate-pdf', {
            body: {
                type: 'receipt',
                data: {
                    ...receiptData,
                    subtotal: receiptData.total
                },
                filename: 'recibo_teste.pdf'
            }
        })

        const receiptAttachments = []
        if (receiptPdf.data?.pdf) {
            receiptAttachments.push({
                filename: 'Recibo_Teste.pdf',
                content: receiptPdf.data.pdf,
                contentType: 'application/pdf'
            })
        } else if (receiptPdf.data?.fallback_html) {
            console.log('Using fallback HTML for Receipt')
            receiptAttachments.push({
                filename: 'Recibo_Teste.html',
                content: receiptPdf.data.fallback_html,
                contentType: 'text/html'
            })
        }

        // 7. Send Receipt Email with PDF
        console.log('Sending Receipt Email...')
        const receiptResult = await supabase.functions.invoke('send-email', {
            body: {
                to: email,
                subject: 'Recibo de Teste - PortaControl',
                html: '<p>Este é um recibo de teste gerado pelo sistema.</p><p>O recibo segue em anexo.</p>',
                attachments: receiptAttachments,
                skip_template: true
            }
        })
        results['receipt'] = receiptResult.data

        return new Response(
            JSON.stringify({ success: true, results }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error) {
        console.error('Error in test-email-system:', error)
        return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    }
})
