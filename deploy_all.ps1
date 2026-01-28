$functions = @(
    "send-email",
    "request-password-reset",
    "send-welcome-email",
    "create-payment",
    "payment-webhook",
    "send-bulk-email",
    "whatsapp-webhook",
    "admin",
    "generate-pdf",
    "get-billing-document",
    "test-email-system",
    "test-smtp",
    "whatsapp",
    "send-user-invitation",
    "accept-invitation",
    "send-bulk-whatsapp"
)

$projectId = "cqhxonfryowaiicgwuac"

Write-Host "Iniciando deploy AUTOMATICO de todas as Edge Functions..." -ForegroundColor Cyan

foreach ($func in $functions) {
    Write-Host "Fazendo deploy de: $func function" -ForegroundColor Yellow
    try {
        # Using --project-ref to avoid interactive prompts
        cmd /c "npx supabase functions deploy $func --project-ref $projectId --no-verify-jwt"
        if ($LASTEXITCODE -eq 0) {
            Write-Host "Sucesso: $func" -ForegroundColor Green
        }
        else {
            Write-Host "Erro ao fazer deploy de: $func" -ForegroundColor Red
        }
    }
    catch {
        Write-Host "Excecao ao tentar deploy de: $func" -ForegroundColor Red
    }
}

Write-Host "Processo finalizado!" -ForegroundColor Cyan
