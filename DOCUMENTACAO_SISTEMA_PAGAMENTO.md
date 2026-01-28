# Documentação Completa - Sistema de Pagamento PortaControl

## Índice
1. [Visão Geral](#visão-geral)
2. [Arquitetura do Sistema](#arquitetura-do-sistema)
3. [Configuração do Super Admin](#configuração-do-super-admin)
4. [Fluxo de Checkout](#fluxo-de-checkout)
5. [API de Pagamento (Edge Function)](#api-de-pagamento-edge-function)
6. [Webhook de Pagamento](#webhook-de-pagamento)
7. [Estrutura de Dados](#estrutura-de-dados)
8. [Métodos de Pagamento Suportados](#métodos-de-pagamento-suportados)
9. [Sistema de Cupons](#sistema-de-cupons)
10. [Exemplos de Implementação](#exemplos-de-implementação)

---

## Visão Geral

O sistema de pagamento do PortaControl é uma solução completa que integra com a API do **Debito.co.mz** para processar pagamentos via:
- **M-Pesa** (Vodacom)
- **eMola** (Movitel)
- **Cartão de Crédito/Débito** (Visa, Mastercard)

O sistema é composto por:
- Interface de configuração para Super Admin
- Página de checkout para clientes
- Edge Function para criação de pagamentos
- Webhook para confirmação de pagamentos
- Sistema de cupons de desconto
- Geração automática de faturas e recibos

---

## Arquitetura do Sistema

```
┌─────────────────┐
│  Super Admin    │
│  PaymentSettings│
│  (Configuração) │
└────────┬────────┘
         │
         │ Salva credenciais
         ▼
┌─────────────────┐
│ system_settings  │
│ debito_config    │
│ (Banco de Dados) │
└────────┬────────┘
         │
         │
┌────────┴────────┐
│   Cliente       │
│   Checkout Page │
└────────┬────────┘
         │
         │ Submete pagamento
         ▼
┌─────────────────┐
│ create-payment   │
│ (Edge Function)  │
└────────┬────────┘
         │
         │ Chama API Debito
         ▼
┌─────────────────┐
│  Debito.co.mz    │
│  API Gateway     │
└────────┬────────┘
         │
         │ Retorna checkout_url
         │ ou transaction_id
         ▼
┌─────────────────┐
│  Cliente paga    │
│  (M-Pesa/Card)   │
└────────┬────────┘
         │
         │ Webhook de confirmação
         ▼
┌─────────────────┐
│ payment-webhook  │
│ (Edge Function)  │
└────────┬────────┘
         │
         │ Atualiza invoice
         │ Ativa plano
         │ Envia emails
         ▼
┌─────────────────┐
│  Sistema         │
│  (Plano Ativo)   │
└─────────────────┘
```

---

## Configuração do Super Admin

### Localização
**Arquivo:** `src/pages/super-admin/PaymentSettings.tsx`

### Funcionalidades

O Super Admin pode configurar as credenciais da API do Debito através da interface administrativa:

#### 1. **Credenciais da API**
- **API Key (PAT)**: Token de Acesso Pessoal do Debito
- Armazenado em: `system_settings` com `key = 'debito_config'`

#### 2. **Carteiras (Wallets)**
Cada método de pagamento requer um ID de carteira específico:
- **M-Pesa Wallet ID**: Para pagamentos via M-Pesa
- **eMola Wallet ID**: Para pagamentos via eMola
- **Card Wallet ID**: Para pagamentos via cartão

#### 3. **Habilitação de Métodos**
O Super Admin pode habilitar/desabilitar cada método:
- `methods.mpesa`: boolean
- `methods.emola`: boolean
- `methods.card`: boolean

### Estrutura de Configuração

```typescript
interface DebitoConfig {
    api_key: string;                    // Token PAT do Debito
    wallets: {
        mpesa: string;                   // ID da carteira M-Pesa
        emola: string;                   // ID da carteira eMola
        card: string;                    // ID da carteira Cartão
    };
    methods: {
        mpesa: boolean;                  // Habilitar/desabilitar M-Pesa
        emola: boolean;                  // Habilitar/desabilitar eMola
        card: boolean;                   // Habilitar/desabilitar Cartão
    };
}
```

### Armazenamento no Banco de Dados

```sql
-- Tabela: system_settings
INSERT INTO system_settings (key, value, updated_at)
VALUES (
    'debito_config',
    '{
        "api_key": "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9...",
        "wallets": {
            "mpesa": "wallet-id-123",
            "emola": "wallet-id-456",
            "card": "wallet-id-789"
        },
        "methods": {
            "mpesa": true,
            "emola": true,
            "card": true
        }
    }'::jsonb,
    NOW()
)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
```

### Teste de Integração

O Super Admin pode testar a integração diretamente na interface:
- Seleciona método de pagamento
- Define valor de teste
- Fornece número de telefone (para métodos móveis)
- Executa pagamento de teste
- Verifica resposta da API

---

## Fluxo de Checkout

### Localização
**Arquivo:** `src/pages/Checkout.tsx`

### Etapas do Checkout

#### **Etapa 1: Seleção do Plano**
- Cliente visualiza planos disponíveis
- Seleciona plano desejado
- Visualiza características e preços

#### **Etapa 2: Informações da Empresa**
- Nome da empresa
- Endereço
- Cidade
- País e Província
- NUIT/CNPJ
- Telefone

#### **Etapa 3: Pagamento**
- **Aplicação de Cupom** (opcional)
  - Cliente insere código do cupom
  - Sistema valida cupom
  - Aplica desconto (percentual ou fixo)
  
- **Seleção do Método de Pagamento**
  - M-Pesa (apenas para MZN)
  - eMola (apenas para MZN)
  - Cartão de Crédito/Débito

- **Confirmação e Pagamento**

### Processo de Submissão

```typescript
// 1. Criar/Atualizar Empresa
const { data: transactionResult } = await supabase.rpc('checkout_transaction', {
    p_company_name: billingInfo.companyName,
    p_address: billingInfo.address,
    p_city: billingInfo.city,
    p_nuit: billingInfo.nuit,
    p_phone: billingInfo.phone,
    p_country: billingInfo.country,
    p_province: billingInfo.province,
    p_plan_id: selectedPlan.id,
    p_amount: selectedPlan.price,
    p_payment_method: paymentMethod
});

// 2. Chamar Edge Function create-payment
const { data: payResult } = await supabase.functions.invoke('create-payment', {
    body: {
        amount: amount,
        mzn_amount: mznAmount,
        currency: currency,
        paymentMethod: paymentMethod,
        phoneNumber: billingInfo.phone,
        companyId: companyId,
        planId: selectedPlan.id,
        couponCode: appliedCoupon ? appliedCoupon.code : null
    }
});

// 3. Redirecionar para checkout (se cartão)
if (paymentMethod === 'card' && payResult?.checkout_url) {
    window.location.href = payResult.checkout_url;
}
```

### Função RPC: `checkout_transaction`

```sql
CREATE OR REPLACE FUNCTION public.checkout_transaction(
    p_company_name text,
    p_address text,
    p_city text,
    p_nuit text,
    p_phone text,
    p_plan_id uuid,
    p_amount numeric,
    p_payment_method text
)
RETURNS json
```

**O que faz:**
1. Cria registro na tabela `companies`
2. Vincula usuário à empresa (`profiles.company_id`)
3. Cria registro em `payment_requests`
4. Retorna `company_id` e `payment_request_id`

---

## API de Pagamento (Edge Function)

### Localização
**Arquivo:** `supabase/functions/create-payment/index.ts`

### Endpoint
```
POST /functions/v1/create-payment
```

### Autenticação
- Requer JWT válido no header `Authorization`
- Exceção: Pagamentos de teste (`companyId === 'TEST_PAYMENT'`)

### Request Body

```typescript
{
    amount: number;              // Valor original
    mzn_amount: number;         // Valor em MZN (conversão)
    currency: string;           // Moeda (MZN, USD, EUR, etc.)
    paymentMethod: string;       // 'mpesa' | 'emola' | 'card'
    phoneNumber?: string;        // Obrigatório para mpesa/emola
    companyId: string;          // UUID da empresa
    planId: string;             // UUID do plano
    couponCode?: string;        // Código do cupom (opcional)
}
```

### Processamento

#### 1. **Validação e Normalização**
```typescript
// Suporta camelCase e snake_case
const paymentMethod = (requestBody.paymentMethod || requestBody.payment_method || '').toLowerCase().trim();
const phoneNumber = (requestBody.phoneNumber || requestBody.phone_number || '').trim();
```

#### 2. **Validação de Cupom** (se fornecido)
```typescript
// Busca cupom no banco
const { data: coupon } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', couponCode.toUpperCase())
    .single();

// Validações:
// - Cupom existe
// - Cupom está ativo
// - Cupom não expirou
// - Cupom não excedeu limite de uso

// Calcula desconto
if (coupon.discount_type === 'percentage') {
    discountValue = calculatedAmount * (coupon.discount_value / 100);
} else {
    discountValue = coupon.discount_value;
}

calculatedAmount = Math.max(0, calculatedAmount - discountValue);
```

#### 3. **Busca Configuração**
```typescript
const { data: configData } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'debito_config')
    .single();

const config = typeof configData.value === 'string'
    ? JSON.parse(configData.value)
    : configData.value;
```

#### 4. **Criação da Fatura**
```typescript
const { data: invoice } = await supabase
    .from('invoices')
    .insert({
        company_id: companyId,
        plan_id: planId,
        status: 'pending',
        amount: calculatedAmount,
        mzn_amount: calculatedMznAmount,
        exchange_rate: exchangeRate,
        currency: currency || plan.currency || 'MZN',
        due_date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString(),
        payment_method: paymentMethod,
        billing_details: {
            name: company.name,
            address: company.address,
            city: company.city,
            nuit: company.cnpj,
            original_currency: currency,
            original_amount: finalAmount,
            coupon: discountDetails
        }
    })
    .select()
    .single();
```

#### 5. **Preparação da Requisição para API Debito**

**Para M-Pesa:**
```typescript
endpoint = `/v1/wallets/${walletId}/c2b/mpesa`
body = {
    amount: calculatedMznAmount,
    msisdn: cleanPhone,  // Apenas últimos 9 dígitos
    reference_description: refDesc  // 1-20 caracteres
}
```

**Para eMola:**
```typescript
endpoint = `/v1/wallets/${walletId}/c2b/emola`
body = {
    amount: calculatedMznAmount,
    msisdn: cleanPhone,
    reference_description: refDesc
}
```

**Para Cartão:**
```typescript
endpoint = `/v1/wallets/${walletId}/card-payment`
body = {
    amount: calculatedMznAmount,
    reference_description: refDesc,
    from_app: 'PortaControl',
    callback_url: 'https://[SUPABASE_URL]/functions/v1/payment-webhook',
    return_url: `${origin}/dashboard/billing?status=return`
}
```

#### 6. **Chamada à API Debito**
```typescript
const response = await fetch(`https://my.debito.co.mz/api${endpoint}`, {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    },
    body: JSON.stringify(body)
});
```

#### 7. **Ativação Imediata do Plano** (para métodos móveis)
```typescript
// Expira planos ativos anteriores
await supabase
    .from('company_plans')
    .update({ status: 'expired', expires_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('status', 'active');

// Ativa novo plano
const expiresAt = new Date();
expiresAt.setDate(expiresAt.getDate() + 30);

await supabase
    .from('company_plans')
    .update({
        status: 'active',
        started_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString()
    })
    .eq('company_id', companyId)
    .eq('plan_id', planId)
    .eq('status', 'pending');

// Marca fatura como paga
await supabase
    .from('invoices')
    .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
        payment_method: paymentMethod
    })
    .eq('id', invoice.id);
```

#### 8. **Resposta**
```typescript
// Para Cartão
{
    success: true,
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number,
    checkout_url: result.checkout_url  // URL para redirecionamento
}

// Para M-Pesa/eMola
{
    success: true,
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number,
    transaction_id: result.transaction_id || result.id || result.reference
}
```

### Tratamento de Erros

```typescript
// Erro 401 - Autenticação
if (response.status === 401) {
    throw new Error(`Erro de autenticação na API do Debito (401): ${errorMessage}`);
}

// Erro de validação de referência
if (errorMessage.includes('Transaction Reference')) {
    throw new Error(`Erro de validação: A referência deve ter entre 1 e 20 caracteres.`);
}
```

---

## Webhook de Pagamento

### Localização
**Arquivo:** `supabase/functions/payment-webhook/index.ts`

### Endpoint
```
POST /functions/v1/payment-webhook
```

### Quando é Chamado
- **Cartão**: Quando o pagamento é confirmado no gateway
- **M-Pesa/eMola**: Quando o pagamento é confirmado pela operadora

### Payload Recebido

```typescript
{
    status: 'success' | 'paid' | 'failed',
    metadata?: {
        company_id: string,
        invoice_id: string,
        plan_id: string
    },
    method?: string,  // Método de pagamento
    // ... outros campos da API Debito
}
```

### Processamento

#### 1. **Validação do Status**
```typescript
const status = body.status || 'success';
if (status !== 'success' && status !== 'paid') {
    return; // Ignora pagamentos não confirmados
}
```

#### 2. **Atualização da Fatura**
```typescript
await supabase
    .from('invoices')
    .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
        payment_method: body.method || 'M-Pesa'
    })
    .eq('id', invoiceId);
```

#### 3. **Ativação do Plano**
```typescript
// Expira planos ativos anteriores
await supabase
    .from('company_plans')
    .update({ status: 'expired', expires_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('status', 'active');

// Ativa novo plano
const expiresAt = new Date();
expiresAt.setDate(expiresAt.getDate() + 30);

await supabase
    .from('company_plans')
    .update({
        status: 'active',
        started_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString()
    })
    .eq('company_id', companyId)
    .eq('plan_id', planId)
    .eq('status', 'pending');
```

#### 4. **Geração e Envio de Recibo**

**Geração do HTML:**
```typescript
const receiptHtml = receiptTemplate({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoice_number,
    paymentDate: new Date(invoice.paid_at).toLocaleDateString('pt-PT'),
    customer: customerData,
    items: invoiceItems,
    total: formattedTotal,
    paymentMethod: body.method || 'M-Pesa / Cartão',
    logoUrl: logoUrl,
    nextBillingDate: nextBillingDate,
    transactionRef: invoice.id,
    qrCodeUrl: qrCodeUrl
});
```

**Geração do PDF:**
```typescript
const pdfResult = await supabase.functions.invoke('generate-pdf', {
    body: {
        type: 'receipt',
        data: templateData,
        filename: `Recibo_${invoice.invoice_number}.pdf`
    }
});
```

**Envio por Email:**
```typescript
await supabase.functions.invoke('send-email', {
    body: {
        to: customerEmail,
        subject: `Recibo de Pagamento PortaControl - ${invoice.invoice_number}`,
        html: receiptHtml,
        company_id: companyId,
        skip_template: true,
        attachments: [{
            filename: `Recibo_${invoice.invoice_number}.pdf`,
            content: pdfResult.data.pdf,
            contentType: 'application/pdf'
        }]
    }
});
```

#### 5. **Email de Boas-Vindas**
```typescript
await supabase.functions.invoke('send-welcome-email', {
    body: {
        companyId: companyId,
        planId: planId || invoice.plan_id,
        userEmail: customerEmail
    }
});
```

#### 6. **Notificação ao Admin**
```typescript
await supabase.functions.invoke('send-email', {
    body: {
        to: ownerEmail,
        subject: `[PortaControl] Novo Pagamento: ${company.name}`,
        html: `
            <h2>Novo Pagamento Confirmado</h2>
            <p><strong>Empresa:</strong> ${company.name}</p>
            <p><strong>Plano:</strong> ${plan.name}</p>
            <p><strong>Valor:</strong> ${templateData.total}</p>
            <p><strong>Fatura:</strong> ${invoice.invoice_number}</p>
        `,
        company_id: companyId,
        skip_template: true
    }
});
```

---

## Estrutura de Dados

### Tabela: `system_settings`

```sql
CREATE TABLE system_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key text UNIQUE NOT NULL,
    value jsonb NOT NULL DEFAULT '{}',
    description text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);
```

**Registro de Configuração:**
```json
{
    "key": "debito_config",
    "value": {
        "api_key": "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9...",
        "wallets": {
            "mpesa": "wallet-id-123",
            "emola": "wallet-id-456",
            "card": "wallet-id-789"
        },
        "methods": {
            "mpesa": true,
            "emola": true,
            "card": true
        }
    }
}
```

### Tabela: `invoices`

```sql
CREATE TABLE invoices (
    id uuid PRIMARY KEY,
    company_id uuid REFERENCES companies(id),
    plan_id uuid REFERENCES plans(id),
    invoice_number text UNIQUE,
    status text,  -- 'pending' | 'paid' | 'cancelled'
    amount numeric,
    mzn_amount numeric,
    exchange_rate numeric,
    currency text,
    due_date timestamp with time zone,
    paid_at timestamp with time zone,
    payment_method text,
    billing_details jsonb,
    created_at timestamp with time zone DEFAULT now()
);
```

**Exemplo de `billing_details`:**
```json
{
    "name": "Empresa Exemplo",
    "address": "Rua Exemplo, 123",
    "city": "Maputo",
    "nuit": "123456789",
    "original_currency": "USD",
    "original_amount": 50.00,
    "coupon": {
        "code": "DESCONTO10",
        "type": "percentage",
        "value": 10,
        "amount_off": 5.00
    }
}
```

### Tabela: `company_plans`

```sql
CREATE TABLE company_plans (
    id uuid PRIMARY KEY,
    company_id uuid REFERENCES companies(id),
    plan_id uuid REFERENCES plans(id),
    status text,  -- 'pending' | 'active' | 'expired' | 'cancelled'
    started_at timestamp with time zone,
    expires_at timestamp with time zone,
    billing_cycle text,
    amount numeric,
    currency text,
    created_at timestamp with time zone DEFAULT now()
);
```

### Tabela: `coupons`

```sql
CREATE TABLE coupons (
    id uuid PRIMARY KEY,
    code text UNIQUE NOT NULL,
    discount_type text,  -- 'percentage' | 'fixed'
    discount_value numeric,
    is_active boolean DEFAULT true,
    expires_at timestamp with time zone,
    max_uses integer,
    used_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now()
);
```

---

## Métodos de Pagamento Suportados

### 1. M-Pesa (Vodacom)

**Endpoint API Debito:**
```
POST /v1/wallets/{wallet_id}/c2b/mpesa
```

**Request:**
```json
{
    "amount": 1000.00,
    "msisdn": "841234567",
    "reference_description": "FAT-123456"
}
```

**Fluxo:**
1. Sistema envia requisição para API Debito
2. API Debito envia solicitação de pagamento para o número M-Pesa
3. Cliente confirma pagamento no celular
4. API Debito confirma pagamento via webhook
5. Sistema ativa plano automaticamente

### 2. eMola (Movitel)

**Endpoint API Debito:**
```
POST /v1/wallets/{wallet_id}/c2b/emola
```

**Request:**
```json
{
    "amount": 1000.00,
    "msisdn": "851234567",
    "reference_description": "FAT-123456"
}
```

**Fluxo:** Idêntico ao M-Pesa

### 3. Cartão de Crédito/Débito

**Endpoint API Debito:**
```
POST /v1/wallets/{wallet_id}/card-payment
```

**Request:**
```json
{
    "amount": 1000.00,
    "reference_description": "FAT-123456",
    "from_app": "PortaControl",
    "callback_url": "https://[SUPABASE_URL]/functions/v1/payment-webhook",
    "return_url": "https://app.portacontrol.com/dashboard/billing?status=return"
}
```

**Response:**
```json
{
    "checkout_url": "https://checkout.debito.co.mz/pay/abc123",
    "transaction_id": "txn_123456"
}
```

**Fluxo:**
1. Sistema recebe `checkout_url` da API Debito
2. Cliente é redirecionado para página de checkout
3. Cliente insere dados do cartão e confirma
4. Gateway processa pagamento
5. Cliente é redirecionado para `return_url`
6. API Debito envia confirmação via webhook
7. Sistema ativa plano

---

## Sistema de Cupons

### Estrutura do Cupom

```typescript
interface Coupon {
    code: string;              // Código único (ex: "DESCONTO10")
    discount_type: 'percentage' | 'fixed';
    discount_value: number;    // 10 (para 10%) ou 50.00 (para 50 MZN)
    is_active: boolean;
    expires_at?: Date;
    max_uses?: number;
    used_count: number;
}
```

### Validação

```typescript
// 1. Cupom existe
const coupon = await supabase
    .from('coupons')
    .select('*')
    .eq('code', code.toUpperCase())
    .single();

// 2. Cupom está ativo
if (!coupon.is_active) throw new Error('Cupom inativo');

// 3. Cupom não expirou
if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    throw new Error('Cupom expirado');
}

// 4. Cupom não excedeu limite
if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
    throw new Error('Limite de uso atingido');
}
```

### Cálculo do Desconto

```typescript
let discountValue = 0;
if (coupon.discount_type === 'percentage') {
    discountValue = amount * (coupon.discount_value / 100);
} else {
    discountValue = coupon.discount_value;
}

const finalAmount = Math.max(0, amount - discountValue);
```

### Atualização do Contador

```typescript
await supabase
    .from('coupons')
    .update({ used_count: coupon.used_count + 1 })
    .eq('id', coupon.id);
```

---

## Exemplos de Implementação

### Exemplo 1: Criar Pagamento M-Pesa

```typescript
const response = await fetch('https://[SUPABASE_URL]/functions/v1/create-payment', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'apikey': SUPABASE_ANON_KEY
    },
    body: JSON.stringify({
        amount: 1000.00,
        mzn_amount: 1000.00,
        currency: 'MZN',
        paymentMethod: 'mpesa',
        phoneNumber: '841234567',
        companyId: 'company-uuid',
        planId: 'plan-uuid'
    })
});

const result = await response.json();
// { success: true, invoice_id: '...', transaction_id: '...' }
```

### Exemplo 2: Criar Pagamento com Cartão

```typescript
const response = await fetch('https://[SUPABASE_URL]/functions/v1/create-payment', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'apikey': SUPABASE_ANON_KEY
    },
    body: JSON.stringify({
        amount: 50.00,
        mzn_amount: 3200.00,  // Conversão USD -> MZN
        currency: 'USD',
        paymentMethod: 'card',
        companyId: 'company-uuid',
        planId: 'plan-uuid'
    })
});

const result = await response.json();
// { success: true, invoice_id: '...', checkout_url: 'https://...' }

// Redirecionar cliente
window.location.href = result.checkout_url;
```

### Exemplo 3: Aplicar Cupom no Checkout

```typescript
// Validar cupom
const { data: coupon } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', 'DESCONTO10')
    .single();

// Calcular desconto
const discount = coupon.discount_type === 'percentage'
    ? amount * (coupon.discount_value / 100)
    : coupon.discount_value;

const finalAmount = amount - discount;

// Criar pagamento com cupom
const response = await fetch('https://[SUPABASE_URL]/functions/v1/create-payment', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify({
        amount: finalAmount,
        mzn_amount: finalAmount,
        currency: 'MZN',
        paymentMethod: 'mpesa',
        phoneNumber: '841234567',
        companyId: 'company-uuid',
        planId: 'plan-uuid',
        couponCode: 'DESCONTO10'
    })
});
```

### Exemplo 4: Configurar Credenciais (Super Admin)

```typescript
const config = {
    api_key: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9...',
    wallets: {
        mpesa: 'wallet-mpesa-123',
        emola: 'wallet-emola-456',
        card: 'wallet-card-789'
    },
    methods: {
        mpesa: true,
        emola: true,
        card: true
    }
};

await supabase
    .from('system_settings')
    .upsert({
        key: 'debito_config',
        value: config,
        updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
```

---

## Considerações Importantes

### Segurança
1. **API Key**: Nunca exponha a API Key no frontend
2. **JWT**: Sempre valide tokens JWT nas Edge Functions
3. **Webhook**: Valide origem dos webhooks (se possível)

### Limitações
1. **Referência**: `reference_description` deve ter entre 1-20 caracteres
2. **Telefone**: Apenas últimos 9 dígitos são usados (formato: 84xxxxxxx)
3. **Moeda**: M-Pesa e eMola apenas para MZN

### Melhorias Futuras
1. Suporte a múltiplas moedas para métodos móveis
2. Sistema de retry para webhooks falhos
3. Dashboard de transações
4. Relatórios financeiros
5. Suporte a assinaturas recorrentes

---

## Troubleshooting

### Erro: "Payment configuration not found"
- Verifique se existe registro em `system_settings` com `key = 'debito_config'`
- Verifique se o Super Admin configurou as credenciais

### Erro: "API Key configuration missing"
- Verifique se `api_key` está preenchido na configuração
- Verifique se não há espaços extras no início/fim da chave

### Erro: "Wallet ID not configured"
- Verifique se o `wallet_id` está configurado para o método selecionado
- Verifique se o método está habilitado (`methods[method] === true`)

### Erro: "Transaction Reference validation"
- A `reference_description` deve ter entre 1-20 caracteres
- Não pode conter caracteres especiais ou quebras de linha

### Pagamento não confirmado
- Verifique logs do webhook no Supabase Dashboard
- Verifique se o `callback_url` está correto
- Verifique se a API Debito está enviando webhooks

---

## Conclusão

Este documento cobre todo o fluxo do sistema de pagamento do PortaControl, desde a configuração inicial pelo Super Admin até a confirmação do pagamento e ativação do plano. O sistema é robusto, suporta múltiplos métodos de pagamento e inclui funcionalidades avançadas como cupons de desconto e geração automática de recibos.

Para implementar um sistema similar em outro projeto, siga a estrutura apresentada e adapte conforme necessário para sua plataforma de pagamento específica.








