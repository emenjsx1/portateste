# Configuração do Checkout Automático

## Visão Geral

O sistema agora suporta checkout automático de visitantes. Quando habilitado, visitantes que estão checked-in há mais tempo do que o `max_visit_hours` configurado serão automaticamente checkados out.

## Como Funciona

1. A função SQL `auto_checkout_visitors()` verifica todos os visitantes que estão `checked_in`
2. Para cada visitante, verifica se:
   - A empresa tem `auto_checkout = true`
   - O visitante está checked-in há mais tempo que `max_visit_hours` da empresa
3. Se ambas condições forem verdadeiras, o visitante é automaticamente checkado out
4. O trigger `notify_visitor_status_change` dispara automaticamente e envia notificações

## Configuração

### 1. Habilitar Checkout Automático na Interface

1. Vá para **Configurações** > **Configurações de Visitas**
2. Ative o toggle **"Check-out Automático"**
3. Configure o **"Tempo Máximo de Visita (horas)"** (padrão: 8 horas)
4. Salve as configurações

### 2. Configurar Cron Job

✅ **CRON JOB JÁ CONFIGURADO AUTOMATICAMENTE!**

O cron job foi configurado automaticamente usando `pg_cron`. Ele executa a cada hora (no minuto 0 de cada hora) e chama a função `run_auto_checkout()` que processa todos os visitantes que excederam o tempo limite.

**Status do Cron Job:**
- **Nome:** `auto-checkout-hourly`
- **Agendamento:** `0 * * * *` (a cada hora)
- **Função:** `public.run_auto_checkout()`
- **Status:** ✅ Ativo

**Verificar Status:**
```sql
SELECT jobid, jobname, schedule, active, command 
FROM cron.job 
WHERE jobname = 'auto-checkout-hourly';
```

**Testar Manualmente:**
```sql
SELECT public.run_auto_checkout();
```

#### Opção Alternativa: Usando Cron Externo (se necessário)

Se por algum motivo o pg_cron não estiver disponível, você pode usar um cron externo:

#### Opção B: Usando Cron Externo (Vercel Cron, GitHub Actions, etc.)

Configure um cron job externo para chamar a Edge Function:

**Vercel Cron (vercel.json):**
```json
{
  "crons": [
    {
      "path": "/api/cron/auto-checkout",
      "schedule": "0 * * * *"
    }
  ]
}
```

**API Route (app/api/cron/auto-checkout/route.ts):**
```typescript
import { NextResponse } from 'next/server'

export async function GET() {
  const response = await fetch(
    `${process.env.SUPABASE_URL}/functions/v1/auto-checkout`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
      },
    }
  )
  
  const data = await response.json()
  return NextResponse.json(data)
}
```

#### Opção C: Usando Serviços de Cron Online

Você pode usar serviços como:
- **cron-job.org**
- **EasyCron**
- **UptimeRobot**

Configure para chamar:
```
POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/auto-checkout
Headers:
  Authorization: Bearer YOUR_SERVICE_ROLE_KEY
  Content-Type: application/json
Body: {}
```

Frequência recomendada: **A cada hora** ou **A cada 30 minutos**

**Nota:** O cron job interno já está configurado e funcionando. Use esta opção apenas se precisar de mais controle ou se o pg_cron não estiver disponível.

## Testando

### Testar Manualmente

Você pode testar a função manualmente chamando a Edge Function:

```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/auto-checkout \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

Ou usando o Supabase Dashboard:
1. Vá para **Edge Functions** > **auto-checkout**
2. Clique em **Invoke**
3. Verifique os logs

### Testar a Função SQL Diretamente

```sql
SELECT * FROM public.auto_checkout_visitors();
```

## Logs e Monitoramento

- Os logs da Edge Function aparecem no Supabase Dashboard > Edge Functions > auto-checkout > Logs
- A função SQL registra um NOTICE com o número de visitantes checkados out
- Verifique os logs regularmente para garantir que está funcionando

## Notas Importantes

1. **Frequência**: Recomenda-se executar a cada hora. Executar muito frequentemente (ex: a cada minuto) pode sobrecarregar o banco de dados.

2. **Performance**: A função usa um índice otimizado (`idx_visitors_auto_checkout`) para melhor performance.

3. **Notificações**: Quando um visitante é checkado out automaticamente, as notificações são enviadas automaticamente via trigger.

4. **Timezone**: A função usa `NOW()` que usa o timezone do servidor. Certifique-se de que está configurado corretamente.

## Troubleshooting

### A função não está checkando out visitantes

1. Verifique se `auto_checkout = true` na tabela `companies`
2. Verifique se `max_visit_hours` está configurado corretamente
3. Verifique se os visitantes estão realmente `checked_in` e têm `check_in_at` preenchido
4. Verifique os logs da Edge Function

### Erro "Unauthorized"

Certifique-se de usar a `SUPABASE_SERVICE_ROLE_KEY` ao chamar a Edge Function, não a chave anon.


