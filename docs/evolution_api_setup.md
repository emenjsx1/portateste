# Evolution API - Guia de Configuração

## Visão Geral

A Evolution API é uma solução robusta para integração WhatsApp Business que permite enviar e receber mensagens programaticamente. Este guia explica como configurar a Evolution API para uso com o PortaControl.

## Pré-requisitos

- Servidor com Docker instalado (recomendado) ou Node.js 18+
- Domínio próprio com certificado SSL
- Número de telefone para WhatsApp Business

## Instalação da Evolution API

### Opção 1: Docker (Recomendado)

```bash
# Clone o repositório
git clone https://github.com/EvolutionAPI/evolution-api.git
cd evolution-api

# Configure as variáveis de ambiente
cp .env.example .env

# Edite o arquivo .env com suas configurações
nano .env
```

### Configurações Essenciais no .env

```env
# URL base da API
SERVER_URL=https://api.seudominio.com

# Chave de API Global (gere uma chave segura)
AUTHENTICATION_API_KEY=sua-chave-api-global-aqui

# Configurações do Banco de Dados
DATABASE_ENABLED=true
DATABASE_PROVIDER=postgresql
DATABASE_CONNECTION_URI=postgresql://user:password@localhost:5432/evolution

# Configurações de Storage (para QR codes e mídia)
STORAGE_TYPE=s3
S3_BUCKET=evolution-api
S3_ACCESS_KEY=sua-access-key
S3_SECRET_KEY=sua-secret-key
```

### Inicie os Containers

```bash
docker-compose up -d
```

## Configuração no PortaControl

### 1. Acesse as Configurações do Super Admin

1. Faça login como Super Admin
2. Navegue para **Configurações** → **Integrações**
3. Localize a seção **Evolution API (WhatsApp)**

### 2. Preencha os Dados de Conexão

- **Evolution API Base URL**: `https://api.seudominio.com`
- **Evolution API Key (Global)**: A chave que você definiu em `AUTHENTICATION_API_KEY`

### 3. Salve as Configurações

Clique em **Guardar** para salvar as configurações.

## Criando uma Instância WhatsApp

### Via Interface do PortaControl

1. Navegue para **WhatsApp** no menu principal
2. Clique em **Nova Instância**
3. Dê um nome à instância (ex: "principal", "suporte", "vendas")
4. Clique em **Criar e Gerar QR Code**
5. Escaneie o QR Code com o WhatsApp no seu telefone:
   - Abra o WhatsApp
   - Toque em **Mais opções** (⋮) → **Dispositivos conectados**
   - Toque em **Conectar um dispositivo**
   - Aponte a câmera para o QR Code

### Via API Diretamente

```bash
curl -X POST https://api.seudominio.com/instance/create \
  -H "apikey: sua-chave-api-global" \
  -H "Content-Type: application/json" \
  -d '{
    "instanceName": "principal",
    "qrcode": true
  }'
```

## Testando a Integração

### Enviar Mensagem de Teste

```bash
curl -X POST https://api.seudominio.com/message/sendText/principal \
  -H "apikey: sua-chave-api-global" \
  -H "Content-Type: application/json" \
  -d '{
    "number": "258841234567",
    "text": "Olá! Esta é uma mensagem de teste do PortaControl."
  }'
```

## Webhooks

A Evolution API pode enviar webhooks para o PortaControl quando eventos ocorrem (mensagens recebidas, status de conexão, etc.).

### Configurar Webhook

```bash
curl -X POST https://api.seudominio.com/webhook/set/principal \
  -H "apikey: sua-chave-api-global" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://seuportacontrol.com/api/whatsapp-webhook",
    "webhook_by_events": true,
    "events": [
      "QRCODE_UPDATED",
      "MESSAGES_UPSERT",
      "CONNECTION_UPDATE"
    ]
  }'
```

## Resolução de Problemas

### QR Code não aparece

1. Verifique se a Evolution API está rodando: `docker ps`
2. Verifique os logs: `docker logs evolution-api`
3. Confirme que a URL base está correta e acessível

### Mensagens não são enviadas

1. Verifique se a instância está conectada
2. Confirme que o número está no formato correto: `258XXXXXXXXX`
3. Verifique os logs da Evolution API

### Erro de Autenticação

1. Confirme que a API Key está correta
2. Verifique se não há espaços extras na chave
3. Teste a conexão com curl

## Recursos Adicionais

- [Documentação Oficial Evolution API](https://doc.evolution-api.com/)
- [GitHub Evolution API](https://github.com/EvolutionAPI/evolution-api)
- [Comunidade no Discord](https://discord.gg/evolutionapi)

## Suporte

Para suporte técnico relacionado ao PortaControl, entre em contato:
- Email: suporte@portacontrol.com
- WhatsApp: +258 84 282 8600

Para questões específicas da Evolution API, consulte a documentação oficial ou a comunidade.
