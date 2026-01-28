// Teste para verificar aprovação de visitantes com tokens únicos
// Verifica se o link só pode ser usado uma vez e se o status é atualizado corretamente

const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

async function testVisitorApprovalToken() {
    console.log('🧪 TESTE: Aprovação de Visitante com Token Único\n');
    console.log('=' .repeat(60));

    try {
        // 1. Buscar empresa de teste
        console.log('\n1️⃣ Buscando empresa de teste...');
        const companiesRes = await fetch(`${SUPABASE_URL}/rest/v1/companies?select=id,name&limit=1`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const companies = await companiesRes.json();
        if (!companies || companies.length === 0) {
            console.error('❌ Nenhuma empresa encontrada.');
            return;
        }

        const company = companies[0];
        console.log(`✅ Empresa: ${company.name} (${company.id})\n`);

        // 2. Criar visitante de teste com approval_token
        console.log('2️⃣ Criando visitante de teste com approval_token...');
        const approvalToken = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
        
        const testVisitor = {
            full_name: 'Visitante Teste Token',
            email: 'teste@example.com',
            phone: '+258840000000',
            company_id: company.id,
            status: 'pending',
            approval_token: approvalToken,
            qr_code: 'TEST-' + Math.random().toString(36).substr(2, 9).toUpperCase()
        };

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
        const visitorData = visitor[0];
        console.log(`✅ Visitante criado: ${visitorData.full_name}`);
        console.log(`   ID: ${visitorData.id}`);
        console.log(`   Token: ${visitorData.approval_token}`);
        console.log(`   Status inicial: ${visitorData.status}\n`);

        // 3. Teste 1: Aprovar visitante usando RPC
        console.log('3️⃣ TESTE 1: Aprovando visitante usando função RPC...');
        const approveRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/approve_visitor_by_token`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_approval_token: approvalToken
            })
        });

        const approveResult = await approveRes.json();
        console.log(`   Status HTTP: ${approveRes.status}`);
        console.log(`   Resultado:`, JSON.stringify(approveResult, null, 2));

        if (approveResult.success) {
            console.log('✅ TESTE 1 PASSOU: Visitante aprovado com sucesso!');
            console.log(`   - Status atualizado para: ${approveResult.status}`);
            console.log(`   - approved_at: ${approveResult.approved_at}`);
        } else {
            console.error('❌ TESTE 1 FALHOU:', approveResult.error);
            return;
        }

        // 4. Verificar status no banco
        console.log('\n4️⃣ Verificando status no banco de dados...');
        const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/visitors?id=eq.${visitorData.id}&select=id,status,approved_at,check_in_at,approval_token`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        const checkData = await checkRes.json();
        const updatedVisitor = checkData[0];
        
        console.log(`   Status no banco: ${updatedVisitor.status}`);
        console.log(`   approved_at: ${updatedVisitor.approved_at}`);
        console.log(`   check_in_at: ${updatedVisitor.check_in_at}`);
        console.log(`   approval_token: ${updatedVisitor.approval_token || 'NULL (invalidado)'}`);

        if (updatedVisitor.status === 'checked_in' && updatedVisitor.approved_at && !updatedVisitor.approval_token) {
            console.log('✅ VERIFICAÇÃO PASSOU: Status atualizado corretamente no banco!');
        } else {
            console.error('❌ VERIFICAÇÃO FALHOU: Status não atualizado corretamente!');
            return;
        }

        // 5. Teste 2: Tentar aprovar novamente (deve falhar - link de uso único)
        console.log('\n5️⃣ TESTE 2: Tentando aprovar novamente com o mesmo token (deve falhar)...');
        const approveRes2 = await fetch(`${SUPABASE_URL}/rest/v1/rpc/approve_visitor_by_token`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_approval_token: approvalToken
            })
        });

        const approveResult2 = await approveRes2.json();
        console.log(`   Status HTTP: ${approveRes2.status}`);
        console.log(`   Resultado:`, JSON.stringify(approveResult2, null, 2));

        // Quando o token é invalidado (NULL), a função não encontra o visitante
        // Isso é o comportamento esperado - token de uso único funciona!
        if (!approveResult2.success && (
            approveResult2.error.includes('já foi') || 
            approveResult2.error.includes('inválido') ||
            approveResult2.error.includes('não encontrado')
        )) {
            console.log('✅ TESTE 2 PASSOU: Token invalidado corretamente - link de uso único funcionando!');
            console.log('   O token foi invalidado (NULL) após primeiro uso, impedindo uso duplicado.');
        } else {
            console.error('❌ TESTE 2 FALHOU: Token deveria estar invalidado mas ainda funciona!');
            console.error('   Resultado inesperado:', approveResult2);
            return;
        }

        // 6. Resumo
        console.log('\n' + '='.repeat(60));
        console.log('📋 RESUMO DOS TESTES:');
        console.log('='.repeat(60));
        console.log('✅ TESTE 1: Aprovação com token único - PASSOU');
        console.log('✅ TESTE 2: Link de uso único (não permite duplicação) - PASSOU');
        console.log('✅ VERIFICAÇÃO: Status atualizado corretamente no banco - PASSOU');
        console.log('\n🎉 TODOS OS TESTES PASSARAM!');
        console.log('\n✅ Funcionalidades verificadas:');
        console.log('   - Token único gerado corretamente');
        console.log('   - Aprovação atualiza status para "checked_in"');
        console.log('   - Token invalidado após uso (single-use link)');
        console.log('   - Não permite aprovação duplicada');

    } catch (error) {
        console.error('\n❌ ERRO durante o teste:', error);
        console.error('Stack:', error.stack);
    }
}

// Executar teste
testVisitorApprovalToken();

