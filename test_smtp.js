// Script para testar conexão SMTP no terminal
// Uso: node test_smtp.js

import nodemailer from 'nodemailer';

// Configuração SMTP (ajusta conforme necessário)
const smtpConfig = {
  host: 'smtp.resend.com', // NOTA: Na imagem estava "stmp.resend.com" (typo)
  port: 465,
  secure: true, // true para 465, false para outras portas
  auth: {
    user: 'leao.security@portacontrol.com',
    pass: process.env.SMTP_PASSWORD || 'INSIRA_AQUI_A_SENHA' // Usa variável de ambiente ou coloca aqui
  },
  tls: {
    rejectUnauthorized: false
  }
};

async function testSMTP() {
  console.log('🔍 Testando conexão SMTP...');
  console.log(`Host: ${smtpConfig.host}`);
  console.log(`Port: ${smtpConfig.port}`);
  console.log(`User: ${smtpConfig.auth.user}`);
  console.log('');

  try {
    // Criar transporter
    const transporter = nodemailer.createTransport(smtpConfig);
    console.log('✅ Transporter criado');

    // Verificar conexão
    console.log('🔐 Verificando conexão...');
    await transporter.verify();
    console.log('✅ Conexão SMTP verificada com sucesso!');

    // Enviar email de teste
    console.log('📧 Enviando email de teste...');
    const info = await transporter.sendMail({
      from: `"Leao Security LDA" <${smtpConfig.auth.user}>`,
      to: 'gestaoleaos026@gmail.com',
      subject: 'Teste SMTP - Terminal',
      html: `
        <h1>✅ Teste SMTP OK!</h1>
        <p>Este email foi enviado via script de teste no terminal.</p>
        <p>Data: ${new Date().toLocaleString('pt-PT')}</p>
      `
    });

    console.log('✅ Email enviado com sucesso!');
    console.log(`Message ID: ${info.messageId}`);
    console.log(`Response: ${info.response}`);

  } catch (error) {
    console.error('❌ Erro ao testar SMTP:');
    console.error(`Código: ${error.code || 'N/A'}`);
    console.error(`Mensagem: ${error.message || 'N/A'}`);
    console.error(`Stack: ${error.stack || 'N/A'}`);
    
    if (error.code === 'EAUTH') {
      console.error('\n💡 Erro de autenticação - verifique username e password');
    } else if (error.code === 'ECONNECTION') {
      console.error('\n💡 Erro de conexão - verifique host e porta');
    } else if (error.code === 'ETIMEDOUT') {
      console.error('\n💡 Timeout - servidor SMTP não respondeu');
    }
    
    process.exit(1);
  }
}

// Executar teste
testSMTP();

