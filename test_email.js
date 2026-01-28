// Native fetch is available in Node.js 18+

const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';
const URL = 'https://cqhxonfryowaiicgwuac.supabase.co/functions/v1/send-email';

async function testEmail() {
    console.log('Sending test email to emenjosepoh7@gmail.com...');

    const payload = {
        to: 'emenjosepoh7@gmail.com',
        subject: 'Teste de Email PortaControl - Terminal',
        html: 'Olá! Este é um teste enviado via script do terminal para verificar a configuração SMTP/Resend.',
        skip_template: false // Let it use the Red/White template
    };

    try {
        const response = await fetch(URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        console.log('Response status:', response.status);
        console.log('Result:', JSON.stringify(result, null, 2));
    } catch (error) {
        console.error('Error:', error);
    }
}

testEmail();
