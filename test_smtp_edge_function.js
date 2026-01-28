// Script para testar SMTP via Edge Function no terminal
// Uso: node test_smtp_edge_function.js

const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'INSIRA_AQUI_A_ANON_KEY';

// Dados SMTP da conta Sheila (ajusta conforme necessário)
const smtpData = {
  to_email: 'gestaoleaos026@gmail.com', // Email de destino para teste
  host: 'smtp.resend.com',
  port: 465,
  username: 'resend', // Para Resend, o username é sempre "resend"
  password: process.env.SMTP_PASSWORD || 'INSIRA_AQUI_A_SENHA', // API key do Resend
  from_email: 'leao.security@portacontrol.com',
  from_name: 'Leao Security LDA',
  type: 'simple'
};

async function testSMTPViaEdgeFunction() {
  console.log('🔍 Testando SMTP via Edge Function...');
  console.log(`Host: ${smtpData.host}`);
  console.log(`Port: ${smtpData.port}`);
  console.log(`Username: ${smtpData.username}`);
  console.log(`From: ${smtpData.from_email}`);
  console.log(`To: ${smtpData.to_email}`);
  console.log('');

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/test-smtp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      },
      body: JSON.stringify(smtpData)
    });

    const responseText = await response.text();
    let responseData;
    
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      console.error('❌ Resposta não é JSON válido:');
      console.error(responseText);
      process.exit(1);
    }

    if (!response.ok) {
      console.error('❌ Erro na Edge Function:');
      console.error(`Status: ${response.status}`);
      console.error(`Erro: ${responseData.error || responseData.message || JSON.stringify(responseData)}`);
      process.exit(1);
    }

    console.log('✅ Teste SMTP bem-sucedido!');
    console.log(`Resposta: ${JSON.stringify(responseData, null, 2)}`);

  } catch (error) {
    console.error('❌ Erro ao testar SMTP:');
    console.error(`Mensagem: ${error.message || 'N/A'}`);
    console.error(`Stack: ${error.stack || 'N/A'}`);
    process.exit(1);
  }
}

// Executar teste
testSMTPViaEdgeFunction();




