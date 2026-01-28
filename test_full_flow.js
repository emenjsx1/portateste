// Native fetch

const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';
const BASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co/functions/v1';

async function testPdfAndEmail() {
    console.log('1. Testing PDF Generation...');

    const pdfData = {
        type: 'invoice',
        data: {
            invoiceNumber: 'INV-TEST-999',
            issueDate: '01/01/2026',
            customer: { name: 'Cliente Teste', address: 'Rua de Teste, 123' },
            items: [{ description: 'Serviço de Teste', amount: '1,000.00 MZN' }],
            total: '1,000.00 MZN'
        },
        filename: 'teste.pdf'
    };

    try {
        const pdfResponse = await fetch(`${BASE_URL}/generate-pdf`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(pdfData)
        });

        const pdfResult = await pdfResponse.json();
        if (!pdfResult.success) {
            console.error('PDF Generation failed:', pdfResult.error);
            return;
        }
        console.log('PDF Generated Successfully (base64 length:', pdfResult.pdf.length, ')');

        console.log('2. Sending Email with PDF Attachment...');
        const emailPayload = {
            to: 'emenjosepoh7@gmail.com',
            subject: 'Teste de Fatura com PDF - PortaControl',
            html: 'Segue em anexo a sua fatura de teste.',
            attachments: [
                {
                    filename: 'Fatura_Teste.pdf',
                    content: pdfResult.pdf,
                    contentType: 'application/pdf'
                }
            ]
        };

        const emailResponse = await fetch(`${BASE_URL}/send-email`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(emailPayload)
        });

        const emailResult = await emailResponse.json();
        console.log('Email Response:', JSON.stringify(emailResult, null, 2));

    } catch (error) {
        console.error('Error:', error);
    }
}

testPdfAndEmail();
