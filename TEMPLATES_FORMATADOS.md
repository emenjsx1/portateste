# 📧 Templates de Mensagens - Como são Enviados Agora

## ✅ Formatação corrigida - Todas as mensagens estão formatadas corretamente!

---

## 📱 WHATSAPP - Templates Formatados

### 1. **Solicitação de Aprovação de Visita (WhatsApp para Gestor)**

```
🔴 *Nova Solicitação de Visita* 🔴

👤 *Visitante:* {visitor_name}
🏢 *Empresa:* {visitor_company}
🏛️ *Departamento:* {department_name}
📝 *Motivo:* {notes}

⏳ *Ação Necessária:*
Clique no link abaixo para aprovar ou rejeitar:

{approval_link}

Obrigado.
```

**Como fica no WhatsApp:**
- Quebras de linha funcionam corretamente ✅
- Emojis organizados ✅
- Formatação em negrito (*texto*) ✅
- Link clicável ✅

---

### 2. **Visita Aprovada (WhatsApp para Visitante)**

```
✅ *Visita Aprovada!* 

Olá {visitor_name}, sua entrada na *{company_name}* foi autorizada por {manager_name}.

Apresente este código na recepção: *{qr_code}*

Obrigado.
```

**Como fica no WhatsApp:**
- Mensagem clara e objetiva ✅
- Código QR destacado em negrito ✅
- Quebras de linha corretas ✅

---

### 3. **Notificação Admin (WhatsApp para Admin)**

```
🔔 *Novo Registo de Visitante* 

👤 {visitor_name} registou-se para visitar {department_name}.
⏳ Estado: Aguardando aprovação de {manager_name}.

Obrigado.
```

**Como fica no WhatsApp:**
- Alert visual com emoji 🔔 ✅
- Informações essenciais destacadas ✅
- Formatação limpa ✅

---

## 📧 EMAIL - Templates Formatados

### 1. **Solicitação de Aprovação de Visita (Email para Gestor)**

**Assunto:** `🔴 Ação Necessária: Novo Visitante Aguardando Aprovação`

**Corpo do Email:**
```html
<p>Olá <strong>{manager_name}</strong>,</p>
<p>Você recebeu uma solicitação de visita.</p>
<hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
<p><strong>👤 Visitante:</strong> {visitor_name}</p>
<p><strong>🏢 Empresa:</strong> {visitor_company}</p>
<p><strong>🏛️ Departamento:</strong> {department_name}</p>
<p><strong>📝 Motivo:</strong> {notes}</p>
<hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
<p><strong>Próxima Ação:</strong></p>
<p>Clique no botão abaixo para aprovar ou rejeitar a entrada:</p>
<p><a href="{approval_link}" style="display: inline-block; background-color: #000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; margin: 10px 0;">GERIR VISITA</a></p>
<p style="color: #666; font-size: 12px;">Ou acesse este link: {approval_link}</p>
<p>Obrigado.</p>
```

**Como fica no Email:**
- Botão estilizado e destacado ✅
- Separadores visuais (linhas) ✅
- Emojis organizados ✅
- Link alternativo para caso o botão não funcione ✅

---

### 2. **Visita Aprovada (Email para Visitante)**

**Assunto:** `✅ Visita Aprovada - {company_name}`

**Corpo do Email:**
```html
<p>Olá <strong>{visitor_name}</strong>,</p>
<p>A sua visita foi <strong>APROVADA</strong> por {manager_name}.</p>
<p>Por favor, dirija-se à recepção e apresente o seguinte código QR para Check-in:</p>
<div style="text-align:center;padding:20px;background:#f0f0f0;margin:20px;border-radius:8px;">
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data={qr_code}" alt="QR Code" style="max-width:150px;" /><br/>
    <strong style="font-size:18px;color:#333;margin-top:10px;display:block;">{qr_code}</strong>
</div>
<p>Obrigado.</p>
```

**Como fica no Email:**
- QR Code visual gerado automaticamente ✅
- Código destacado em caixa cinza ✅
- Mensagem clara e direta ✅

---

### 3. **Registo Recebido - Aguardando Aprovação (Email para Visitante)**

**Assunto:** `Registo Recebido - Aguarde Aprovação`

**Corpo do Email:**
```html
<p>Olá <strong>{visitor_name}</strong>,</p>
<p>Obrigado pelo seu registo para visitar a <strong>{company_name}</strong>.</p>
<hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
<p><strong>Detalhes da Visita:</strong></p>
<p>🏛️ Departamento: {department_name}</p>
<p>👨‍💼 Gestor: {manager_name}</p>
<p>⏳ Estado: <strong>Aguardando Aprovação</strong></p>
<hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
<p>Você receberá uma notificação assim que o gestor aprovar a sua entrada.</p>
<p>Obrigado pela compreensão.</p>
```

**Como fica no Email:**
- Layout organizado com separadores ✅
- Status destacado em negrito ✅
- Informações claras e completas ✅

---

## 🎉 Email de Boas-Vindas (Novo Cliente)

**Assunto:** `Bem-vindo ao PortaControl! 🎉`

**Corpo do Email:**
```html
<!DOCTYPE html>
<html>
<head>
  <style>
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .header { text-align: center; margin-bottom: 40px; background-color: #6d28d9; padding: 30px; border-radius: 8px; color: white; }
    .title { font-size: 28px; font-weight: bold; color: #1e293b; margin: 30px 0 20px; text-align: center; }
    .highlight { background-color: #f5f3ff; border-left: 4px solid #6d28d9; padding: 20px; margin: 30px 0; }
    .cta-button { display: inline-block; background-color: #6d28d9; color: #ffffff !important; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/portacontrol-logo.png" alt="PortaControl" />
      <div>PortaControl</div>
    </div>
    
    <h1 class="title">Bem-vindo ao PortaControl! 🎉</h1>
    
    <div class="content">
      <p>Olá,</p>
      <p>É com grande prazer que damos as boas-vindas à <strong>{companyName}</strong> ao PortaControl!</p>
      <p>A sua conta foi criada com sucesso e já está pronta para usar. Aqui está um resumo da sua subscrição:</p>
      
      <div class="highlight">
        <strong>Plano Ativo:</strong> {planName}<br>
        <strong>Email da Conta:</strong> {userEmail}
      </div>
      
      <p><strong>Próximos Passos:</strong></p>
      <ol>
        <li>Aceda ao seu dashboard e configure os departamentos da sua empresa</li>
        <li>Adicione utilizadores à sua equipa</li>
        <li>Comece a registar visitantes e a gerir o acesso às suas instalações</li>
      </ol>
      
      <div style="text-align: center;">
        <a href="https://app.portacontrol.com/dashboard" class="cta-button">Aceder ao Dashboard</a>
      </div>
      
      <p>Se tiver alguma dúvida ou precisar de ajuda, não hesite em contactar a nossa equipa de suporte.</p>
      <p>Obrigado por escolher o PortaControl!</p>
    </div>
  </div>
</body>
</html>
```

**Como fica no Email:**
- Design profissional e moderno ✅
- Botão CTA destacado ✅
- Informações do plano destacadas em caixa ✅
- Logo e branding ✅

---

## 🔧 Melhorias Implementadas

1. ✅ **Quebras de linha no WhatsApp:** O código agora substitui `\n` por quebras reais antes de enviar
2. ✅ **Templates HTML estruturados:** Todos os emails têm layout profissional
3. ✅ **Emojis organizados:** Usados de forma consistente e profissional
4. ✅ **Botões clicáveis:** Emails têm botões estilizados com fallback de link
5. ✅ **QR Codes visuais:** Gerados automaticamente quando necessário
6. ✅ **Separadores visuais:** Linhas HR para organizar conteúdo
7. ✅ **Formatação em negrito:** Destaque para informações importantes
8. ✅ **Responsivo:** Templates funcionam bem em desktop e mobile

---

## 📝 Variáveis Disponíveis

Todos os templates suportam estas variáveis:

- `{visitor_name}` - Nome completo do visitante
- `{visitor_company}` - Empresa do visitante
- `{company_name}` - Nome da empresa visitada
- `{department_name}` - Nome do departamento
- `{manager_name}` - Nome do gestor responsável
- `{notes}` - Motivo da visita
- `{approval_link}` - Link para aprovar/rejeitar visita
- `{qr_code}` - Código QR para check-in
- `{feedback_link}` - Link para feedback após visita

---

**✅ Tudo formatado e pronto para envio!**

