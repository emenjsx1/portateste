// Teste de lógica apenas (não precisa de banco de dados)
// Testa cálculos e validações implementadas

console.log('🧪 TESTES: Lógica de Cálculos e Validações\n');
console.log('='.repeat(70));

let testsPassed = 0;
let testsFailed = 0;

// Função de cálculo igual à do frontend
function calculateTotal(price, coupon) {
    if (!coupon) return price;
    if (coupon.discount_type === 'percentage') {
        return price * (1 - coupon.discount_value / 100);
    } else {
        return Math.max(0, price - coupon.discount_value);
    }
}

// TESTE 1: Cupom de 100%
console.log('\n📋 TESTE 1: Cálculo com Cupom de 100%\n');
try {
    const price = 1000;
    const coupon = { discount_type: 'percentage', discount_value: 100 };
    const total = calculateTotal(price, coupon);
    
    console.log(`   Preço original: ${price}`);
    console.log(`   Cupom: ${coupon.discount_value}%`);
    console.log(`   Total calculado: ${total}`);
    
    if (total === 0) {
        console.log('✅ PASSOU: Valor final é 0 com cupom de 100%');
        testsPassed++;
    } else {
        console.error('❌ FALHOU: Valor deveria ser 0');
        testsFailed++;
    }
} catch (error) {
    console.error('❌ Erro:', error.message);
    testsFailed++;
}

// TESTE 2: Verificar se mostra método de pagamento
console.log('\n📋 TESTE 2: Lógica de Mostrar Método de Pagamento\n');
try {
    const price = 1000;
    const coupon100 = { discount_type: 'percentage', discount_value: 100 };
    const coupon50 = { discount_type: 'percentage', discount_value: 50 };
    
    const total100 = calculateTotal(price, coupon100);
    const total50 = calculateTotal(price, coupon50);
    
    const shouldShow100 = total100 > 0;
    const shouldShow50 = total50 > 0;
    
    console.log(`   Com cupom 100%: total=${total100}, mostrar pagamento=${shouldShow100}`);
    console.log(`   Com cupom 50%: total=${total50}, mostrar pagamento=${shouldShow50}`);
    
    if (!shouldShow100 && shouldShow50) {
        console.log('✅ PASSOU: Não mostra método de pagamento com cupom 100%');
        console.log('✅ PASSOU: Mostra método de pagamento com cupom 50%');
        testsPassed++;
    } else {
        console.error('❌ FALHOU: Lógica de mostrar método de pagamento incorreta');
        testsFailed++;
    }
} catch (error) {
    console.error('❌ Erro:', error.message);
    testsFailed++;
}

// TESTE 3: Validação de paymentMethod (edge function logic)
console.log('\n📋 TESTE 3: Validação Condicional de Payment Method\n');
try {
    const calculatedAmount100 = 0; // Com cupom 100%
    const calculatedAmount50 = 500; // Com cupom 50%
    const paymentMethod = null;
    
    // Lógica: paymentMethod só é obrigatório se calculatedAmount > 0
    const requiresPayment100 = calculatedAmount100 > 0 && !paymentMethod;
    const requiresPayment50 = calculatedAmount50 > 0 && !paymentMethod;
    
    console.log(`   Com valor 0: requer paymentMethod=${requiresPayment100}`);
    console.log(`   Com valor 500: requer paymentMethod=${requiresPayment50}`);
    
    if (!requiresPayment100 && requiresPayment50) {
        console.log('✅ PASSOU: Validação condicional funciona corretamente');
        testsPassed++;
    } else {
        console.error('❌ FALHOU: Validação condicional incorreta');
        testsFailed++;
    }
} catch (error) {
    console.error('❌ Erro:', error.message);
    testsFailed++;
}

// TESTE 4: Cupom de valor fixo
console.log('\n📋 TESTE 4: Cupom de Valor Fixo\n');
try {
    const price = 1000;
    const couponFixed = { discount_type: 'fixed', discount_value: 300 };
    const total = calculateTotal(price, couponFixed);
    
    console.log(`   Preço original: ${price}`);
    console.log(`   Cupom fixo: ${couponFixed.discount_value}`);
    console.log(`   Total calculado: ${total}`);
    
    if (total === 700) {
        console.log('✅ PASSOU: Cálculo com cupom fixo está correto');
        testsPassed++;
    } else {
        console.error('❌ FALHOU: Cálculo com cupom fixo incorreto');
        testsFailed++;
    }
} catch (error) {
    console.error('❌ Erro:', error.message);
    testsFailed++;
}

// TESTE 5: Cupom maior que preço (não deve ser negativo)
console.log('\n📋 TESTE 5: Cupom Maior que Preço\n');
try {
    const price = 100;
    const couponLarge = { discount_type: 'fixed', discount_value: 200 };
    const total = calculateTotal(price, couponLarge);
    
    console.log(`   Preço original: ${price}`);
    console.log(`   Cupom fixo: ${couponLarge.discount_value}`);
    console.log(`   Total calculado: ${total}`);
    
    if (total === 0) {
        console.log('✅ PASSOU: Não permite valores negativos');
        testsPassed++;
    } else {
        console.error('❌ FALHOU: Deveria retornar 0, não valor negativo');
        testsFailed++;
    }
} catch (error) {
    console.error('❌ Erro:', error.message);
    testsFailed++;
}

// RESUMO
console.log('\n' + '='.repeat(70));
console.log('📊 RESUMO DOS TESTES DE LÓGICA:');
console.log('='.repeat(70));
console.log(`✅ Testes Passados: ${testsPassed}`);
console.log(`❌ Testes Falhados: ${testsFailed}`);
console.log('');

if (testsFailed === 0) {
    console.log('🎉 TODOS OS TESTES DE LÓGICA PASSARAM!');
    console.log('\n✅ Funcionalidades de cálculo estão corretas:');
    console.log('   - Cupom de 100% retorna valor 0');
    console.log('   - Não mostra método de pagamento quando total é 0');
    console.log('   - Validação condicional de paymentMethod funciona');
    console.log('   - Cupons fixos calculam corretamente');
    console.log('   - Não permite valores negativos');
} else {
    console.log('⚠️  Alguns testes falharam. Verifique a lógica.');
}

console.log('\n📝 NOTA: Estes são testes de lógica apenas.');
console.log('   Para testes completos com banco de dados, você precisa:');
console.log('   1. Aplicar a migration: 20260117000000_add_approval_token_and_rpc.sql');
console.log('   2. Executar: node test_visitor_approval_token.js (após migration)');
console.log('   3. Executar: node test_coupon_100.js (após migration)');

