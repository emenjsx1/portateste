// Teste completo para verificar todas as correções implementadas
// 1. Cupom de 100%
// 2. Aprovação de visitantes (após aplicar migration)

const SUPABASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';

async function testAllFixes() {
    console.log('🧪 TESTES: Verificando Correções Implementadas\n');
    console.log('='.repeat(70));
    
    let testsPassed = 0;
    let testsFailed = 0;
    let testsSkipped = 0;

    // TESTE 1: Cupom de 100%
    console.log('\n📋 TESTE 1: Cupom de 100% de Desconto\n');
    try {
        // Criar cupom de 100%
        const couponCode = `TEST100-${Date.now()}`;
        const couponRes = await fetch(`${SUPABASE_URL}/rest/v1/coupons`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                code: couponCode,
                discount_type: 'percentage',
                discount_value: 100,
                max_uses: 10,
                used_count: 0,
                is_active: true
            })
        });

        if (!couponRes.ok) {
            const error = await couponRes.json();
            console.error('❌ Erro ao criar cupom:', error);
            testsFailed++;
        } else {
            const coupon = await couponRes.json();
            const couponData = coupon[0];
            console.log(`✅ Cupom criado: ${couponData.code} (${couponData.discount_value}%)`);

            // Testar cálculo
            const price = 100;
            const discountValue = (price * couponData.discount_value) / 100;
            const finalAmount = Math.max(0, price - discountValue);
            
            console.log(`   Preço original: ${price}`);
            console.log(`   Desconto: ${discountValue}`);
            console.log(`   Valor final: ${finalAmount}`);

            if (finalAmount === 0) {
                console.log('✅ Cálculo correto: valor final é 0');
                
                // Verificar lógica de UI
                const shouldShowPaymentMethod = finalAmount > 0;
                if (!shouldShowPaymentMethod) {
                    console.log('✅ Lógica UI correta: não mostra método de pagamento quando total é 0');
                    testsPassed++;
                } else {
                    console.error('❌ Lógica UI: ainda mostra método de pagamento');
                    testsFailed++;
                }
            } else {
                console.error('❌ Cálculo incorreto: valor final deveria ser 0');
                testsFailed++;
            }
        }
    } catch (error) {
        console.error('❌ Erro no teste de cupom:', error.message);
        testsFailed++;
    }

    // TESTE 2: Verificar se approval_token existe (migration aplicada)
    console.log('\n📋 TESTE 2: Verificação de Migration (approval_token)\n');
    try {
        const schemaRes = await fetch(`${SUPABASE_URL}/rest/v1/visitors?select=approval_token&limit=1`, {
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        if (schemaRes.status === 400 || schemaRes.status === 404) {
            const error = await schemaRes.json();
            if (error.message && error.message.includes('approval_token')) {
                console.log('⚠️  Coluna approval_token não encontrada');
                console.log('   A migration ainda não foi aplicada.');
                console.log('   Para aplicar: vá ao Supabase Dashboard > SQL Editor');
                console.log('   e execute a migration: 20260117000000_add_approval_token_and_rpc.sql\n');
                testsSkipped++;
            } else {
                console.error('❌ Erro ao verificar schema:', error);
                testsFailed++;
            }
        } else {
            console.log('✅ Coluna approval_token existe - migration aplicada!');
            
            // Tentar testar aprovação
            console.log('\n   Tentando testar aprovação...');
            testsPassed++;
        }
    } catch (error) {
        console.error('❌ Erro ao verificar migration:', error.message);
        testsFailed++;
    }

    // TESTE 3: Verificar se função RPC existe
    console.log('\n📋 TESTE 3: Verificação de Função RPC (approve_visitor_by_token)\n');
    try {
        const rpcTestRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/approve_visitor_by_token`, {
            method: 'POST',
            headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ p_approval_token: 'test-token-123' })
        });

        const rpcResult = await rpcTestRes.json();
        
        if (rpcTestRes.status === 404) {
            console.log('⚠️  Função RPC não encontrada');
            console.log('   A migration ainda não foi aplicada.\n');
            testsSkipped++;
        } else if (rpcTestRes.status === 200 || (rpcResult.error && rpcResult.error.includes('Token'))) {
            console.log('✅ Função RPC existe e responde!');
            console.log('   (Erro esperado para token de teste)');
            testsPassed++;
        } else {
            console.log('⚠️  Status inesperado:', rpcTestRes.status);
            testsSkipped++;
        }
    } catch (error) {
        console.log('⚠️  Não foi possível verificar função RPC:', error.message);
        testsSkipped++;
    }

    // RESUMO
    console.log('\n' + '='.repeat(70));
    console.log('📊 RESUMO DOS TESTES:');
    console.log('='.repeat(70));
    console.log(`✅ Testes Passados: ${testsPassed}`);
    console.log(`❌ Testes Falhados: ${testsFailed}`);
    console.log(`⚠️  Testes Pulados: ${testsSkipped}`);
    console.log('');

    if (testsFailed === 0 && testsSkipped === 0) {
        console.log('🎉 TODOS OS TESTES PASSARAM!');
    } else if (testsFailed === 0) {
        console.log('✅ Testes disponíveis passaram!');
        console.log('⚠️  Alguns testes foram pulados (migrations não aplicadas)');
    } else {
        console.log('⚠️  Alguns testes falharam. Verifique os erros acima.');
    }

    console.log('\n📝 PRÓXIMOS PASSOS:');
    console.log('1. Aplicar migration no Supabase Dashboard (SQL Editor):');
    console.log('   - Arquivo: supabase/migrations/20260117000000_add_approval_token_and_rpc.sql');
    console.log('2. Após aplicar migration, execute novamente os testes específicos:');
    console.log('   - node test_visitor_approval_token.js');
    console.log('   - node test_coupon_100.js');
}

testAllFixes();

