// Test send-bulk-email function directly
const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

// Para testar com autenticação, você precisa de um token de usuário autenticado
// Este script testa sem autenticação primeiro para ver o erro

async function testSendBulkEmail() {
    console.log('🔵 Testando send-bulk-email diretamente...\n');
    
    const testEmail = process.argv[2] || 'emenjoseph7@gmail.com';
    console.log(`📧 Email de teste: ${testEmail}\n`);

    const payload = {
        subject: 'Teste de Email em Massa',
        content: '<h1>Teste de Email em Massa</h1><p>Este é um teste direto do send-bulk-email.</p>',
        audience: 'specific_user',
        specific_email: testEmail
    };

    try {
        console.log('📤 Enviando requisição...');
        console.log('📦 Payload:', JSON.stringify(payload, null, 2));
        
        const response = await fetch(`${SUPABASE_URL}/functions/v1/send-bulk-email`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        
        console.log('\n📊 Status:', response.status, response.statusText);
        console.log('📦 Resposta:', JSON.stringify(result, null, 2));
        
        if (response.ok && result.success) {
            console.log('\n✅ Email enviado com sucesso!');
            console.log(`📧 Enviado para: ${result.count || 0} destinatário(s)`);
        } else {
            console.log('\n❌ Erro ao enviar email!');
            if (result.error) {
                console.log(`❌ Erro: ${result.error}`);
            }
        }
    } catch (error) {
        console.error('❌ Erro:', error.message);
        console.error('Stack:', error.stack);
    }
}

testSendBulkEmail();




