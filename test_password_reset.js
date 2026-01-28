// Test password reset function
const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

async function testPasswordReset() {
    console.log('🔵 Testando recuperação de senha...\n');
    
    // Substitua pelo email que você quer testar
    const testEmail = process.argv[2] || 'tzanya@example.com';
    
    console.log(`📧 Email de teste: ${testEmail}\n`);

    try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/request-password-reset`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email: testEmail })
        });

        const result = await response.json();
        
        console.log('📊 Status:', response.status, response.statusText);
        console.log('📦 Resposta:', JSON.stringify(result, null, 2));
        
        if (response.ok) {
            console.log('\n✅ Função executada com sucesso!');
            console.log('⚠️  Verifique os logs no Supabase Dashboard para ver se o email foi enviado.');
        } else {
            console.log('\n❌ Erro na função!');
        }
    } catch (error) {
        console.error('❌ Erro:', error.message);
        console.error('Stack:', error.stack);
    }
}

testPasswordReset();




