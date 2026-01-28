// Script para testar as notificações de visitante formatadas
// Uso: node test_visitor_notifications.js

const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

async function testVisitorNotifications() {
    console.log('🧪 Testando Notificações de Visitante Formatadas...\n');

    // Primeiro, vamos buscar ou criar um visitante de teste
    try {
        // Buscar uma empresa existente
        const companiesRes = await fetch(`${SUPABASE_URL}/rest/v1/companies?select=id,name,email,phone&limit=1`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const companies = await companiesRes.json();
        if (!companies || companies.length === 0) {
            console.error('❌ Nenhuma empresa encontrada. Crie uma empresa primeiro.');
            return;
        }

        const company = companies[0];
        console.log(`✅ Empresa encontrada: ${company.name} (${company.id})\n`);

        // Buscar departamento e gestor
        const deptRes = await fetch(`${SUPABASE_URL}/rest/v1/departments?select=id,name&company_id=eq.${company.id}&limit=1`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const departments = await deptRes.json();
        if (!departments || departments.length === 0) {
            console.error('❌ Nenhum departamento encontrado. Crie um departamento primeiro.');
            return;
        }

        const department = departments[0];
        console.log(`✅ Departamento encontrado: ${department.name}\n`);

        // Buscar gestor
        const managerRes = await fetch(`${SUPABASE_URL}/rest/v1/managers?select=id,name,email,phone&department_id=eq.${department.id}&limit=1`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const managers = await managerRes.json();

        // Criar visitante de teste
        const testVisitor = {
            full_name: 'Visitante Teste Formatado',
            email: 'teste@example.com', // Altere para seu email de teste
            phone: '+258840000000', // Altere para seu número de teste
            company_name: 'Empresa Teste',
            notes: 'Teste de mensagens formatadas - Verificando quebras de linha e emojis',
            company_id: company.id,
            department_id: department.id,
            manager_id: managers && managers.length > 0 ? managers[0].id : null,
            status: 'pending',
            qr_code: 'TEST-' + Math.random().toString(36).substr(2, 9).toUpperCase()
        };

        console.log('📝 Criando visitante de teste...');
        const visitorRes = await fetch(`${SUPABASE_URL}/rest/v1/visitors`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(testVisitor)
        });

        if (!visitorRes.ok) {
            const error = await visitorRes.json();
            console.error('❌ Erro ao criar visitante:', error);
            return;
        }

        const visitor = await visitorRes.json();
        console.log(`✅ Visitante criado: ${visitor[0].full_name} (${visitor[0].id})\n`);

        // Teste 1: Solicitação de Aprovação (New Visitor)
        console.log('📧 Teste 1: Enviando Solicitação de Aprovação...');
        console.log('   - Email para Gestor');
        console.log('   - WhatsApp para Gestor');
        console.log('   - Email para Visitante (Pendente)');
        console.log('   - WhatsApp para Admin\n');

        const approvalRequestRes = await fetch(`${SUPABASE_URL}/functions/v1/send-visitor-notifications`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                visitor_id: visitor[0].id,
                event_type: 'new_visitor',
                company_id: company.id
            })
        });

        const approvalRequestResult = await approvalRequestRes.json();
        console.log('✅ Resultado:', JSON.stringify(approvalRequestResult, null, 2));
        console.log('\n⏳ Aguarde 5 segundos para verificar os envios...\n');
        await new Promise(resolve => setTimeout(resolve, 5000));

        // Atualizar visitante para aprovado
        console.log('📝 Aprovando visitante...');
        const updateRes = await fetch(`${SUPABASE_URL}/rest/v1/visitors?id=eq.${visitor[0].id}`, {
            method: 'PATCH',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                status: 'approved',
                approved_at: new Date().toISOString()
            })
        });

        if (updateRes.ok) {
            console.log('✅ Visitante aprovado\n');

            // Teste 2: Visita Aprovada
            console.log('📧 Teste 2: Enviando Notificação de Visita Aprovada...');
            console.log('   - Email para Visitante (com QR Code)');
            console.log('   - WhatsApp para Visitante (com QR Code)\n');

            const approvedRes = await fetch(`${SUPABASE_URL}/functions/v1/send-visitor-notifications`, {
                method: 'POST',
                headers: {
                    'apikey': ANON_KEY,
                    'Authorization': `Bearer ${ANON_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    visitor_id: visitor[0].id,
                    event_type: 'visitor_approved',
                    company_id: company.id
                })
            });

            const approvedResult = await approvedRes.json();
            console.log('✅ Resultado:', JSON.stringify(approvedResult, null, 2));
        }

        console.log('\n🎉 Testes concluídos!');
        console.log('\n📋 Verifique:');
        console.log('   1. Email do gestor (solicitação de aprovação)');
        console.log('   2. WhatsApp do gestor (solicitação de aprovação)');
        console.log('   3. Email do visitante (pendente e depois aprovado)');
        console.log('   4. WhatsApp do visitante (aprovado com QR Code)');
        console.log('   5. WhatsApp do admin (notificação)');
        console.log('\n✅ As mensagens devem estar formatadas corretamente:');
        console.log('   - Quebras de linha no WhatsApp funcionando');
        console.log('   - Emojis organizados');
        console.log('   - Botões no email clicáveis');
        console.log('   - QR Code visual no email');

    } catch (error) {
        console.error('❌ Erro durante o teste:', error);
    }
}

// Executar teste
testVisitorNotifications();

