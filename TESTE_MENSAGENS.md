# 🧪 Como Testar as Mensagens Formatadas

## ✅ Opções de Teste

### Opção 1: Teste via Dashboard (Recomendado)

1. **Acesse o Dashboard:**
   - Entre no sistema: https://portacontrol.com
   - Faça login com suas credenciais

2. **Teste Solicitação de Aprovação:**
   - Vá em **Visitantes** > **Adicionar Visitante**
   - Preencha os dados:
     - Nome: `Teste Formatado`
     - Email: `seu-email@exemplo.com` (use um email seu)
     - Telefone: `+258840000000` (use seu número WhatsApp)
     - Empresa: Qualquer
     - Departamento: Selecione um departamento que tenha gestor
     - Motivo: `Teste de mensagens formatadas`
   - Clique em **Registar**
   - ✅ Você deve receber:
     - **Email** (se gestor tiver email)
     - **WhatsApp** (se gestor tiver telefone)
     - **Email para visitante** (pendente)

3. **Teste Visita Aprovada:**
   - Vá em **Visitantes** > Encontre o visitante criado
   - Clique em **Aprovar**
   - ✅ Você deve receber:
     - **Email** para visitante (com QR Code visual)
     - **WhatsApp** para visitante (com código destacado)

---

### Opção 2: Teste via Script Node.js

Execute o script que criei:

```bash
node test_visitor_notifications.js
```

**O que o script faz:**
1. Cria um visitante de teste automaticamente
2. Envia solicitação de aprovação (email + WhatsApp)
3. Aprova o visitante
4. Envia notificação de aprovação (email + WhatsApp)

**Antes de executar:**
- Certifique-se de ter Node.js instalado
- Edite o arquivo `test_visitor_notifications.js` e altere:
  - Email de teste (linha 60)
  - Telefone de teste (linha 61)

---

### Opção 3: Teste Email de Boas-Vindas

1. **Via Dashboard:**
   - Vá em **Super Admin** > **Configurações de Pagamento**
   - Clique em **Testar Pagamento**
   - Complete um pagamento de teste
   - ✅ Você deve receber email de boas-vindas após pagamento

2. **Via Edge Function:**
   ```javascript
   // Use o Supabase Dashboard ou invoque diretamente:
   const { data, error } = await supabase.functions.invoke('send-welcome-email', {
     body: {
       companyId: 'ID_DA_EMPRESA',
       planId: 'ID_DO_PLANO',
       userEmail: 'seu-email@exemplo.com'
     }
   });
   ```

---

## 📋 Checklist de Verificação

### ✅ WhatsApp - Verificar:
- [ ] Quebras de linha funcionam (não aparece `\n`)
- [ ] Emojis aparecem corretamente (🔴 ✅ 👤 🏢 🏛️ 📝)
- [ ] Texto em negrito funciona (*texto*)
- [ ] Links são clicáveis
- [ ] Mensagem está organizada e legível

### ✅ Email - Verificar:
- [ ] Layout HTML está renderizado corretamente
- [ ] Botão "GERIR VISITA" é clicável e estilizado (preto)
- [ ] QR Code aparece como imagem (não só código)
- [ ] Separadores visuais (linhas HR) aparecem
- [ ] Emojis aparecem corretamente
- [ ] Email está responsivo (funciona no mobile)

### ✅ Email de Boas-Vindas - Verificar:
- [ ] Design profissional (header roxo)
- [ ] Informações do plano destacadas
- [ ] Botão "Aceder ao Dashboard" é clicável
- [ ] Logo aparece corretamente

---

## 🔍 Verificar Logs

Para ver os logs das Edge Functions:

1. **Via Supabase Dashboard:**
   - Vá em **Edge Functions** > **Logs**
   - Filtre por `send-visitor-notifications`
   - Verifique se há erros 500 ou mensagens de sucesso

2. **Via MCP:**
   ```bash
   # Logs estão disponíveis na última hora
   ```

---

## ⚠️ Problemas Comuns

### Email não chega:
1. Verifique se o SMTP global está configurado em **Super Admin** > **Configurações**
2. Verifique se a empresa tem SMTP próprio configurado
3. Verifique logs da função `send-email` para erros

### WhatsApp não chega:
1. Verifique se há instância WhatsApp conectada (Dashboard > WhatsApp)
2. Verifique logs da função `whatsapp` para erros
3. Verifique se o número está no formato correto: `+258840000000`

### Mensagens com `\n` literal:
1. ✅ **CORRIGIDO** - A função agora substitui `\n` por quebras reais
2. Se ainda aparecer, verifique se está usando a versão mais recente (v6)

---

## 🎯 O Que Esperar

### WhatsApp - Formato Correto:
```
🔴 *Nova Solicitação de Visita* 🔴

👤 *Visitante:* João Silva
🏢 *Empresa:* Empresa XYZ
🏛️ *Departamento:* RH
📝 *Motivo:* Entrevista

Para aprovar ou recusar, acesse:
https://portacontrol.com/approve-visitor/abc123

Obrigado.
```

### Email - Formato Correto:
- Header com logo (se configurado)
- Botão preto estilizado "GERIR VISITA"
- Separadores visuais entre seções
- QR Code como imagem (não texto)
- Layout responsivo

---

**✅ Tudo pronto para testar!**

