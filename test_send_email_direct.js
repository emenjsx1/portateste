// Test send-email function directly
const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

async function testSendEmail() {
    console.log('🔵 Testando send-email diretamente (sem company_id - deve usar SMTP global)...\n');
    
    const testEmail = process.argv[2] || 'tzanya@example.com';
    console.log(`📧 Email de teste: ${testEmail}\n`);

    const payload = {
        to: testEmail,
        subject: 'Teste de Email - SMTP Global',
        html: '<h1>Teste de Email</h1><p>Este é um teste direto do send-email usando SMTP global.</p>'
        // NÃO passar company_id para forçar uso do SMTP global
    };

    try {
        console.log('📤 Enviando requisição...');
        const response = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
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
            console.log(`📧 Provider usado: ${result.provider || 'unknown'}`);
            console.log(`📧 From: ${result.from || 'N/A'}`);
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

testSendEmail();




