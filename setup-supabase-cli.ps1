# Script para configurar Supabase CLI
# Execute este script no PowerShell

Write-Host "=== Configuração do Supabase CLI ===" -ForegroundColor Cyan
Write-Host ""

# Verificar se o Supabase CLI está instalado
Write-Host "Verificando instalação do Supabase CLI..." -ForegroundColor Yellow
$cliVersion = supabase --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Supabase CLI instalado: $cliVersion" -ForegroundColor Green
} else {
    Write-Host "✗ Supabase CLI não encontrado. Instale primeiro:" -ForegroundColor Red
    Write-Host "  scoop install supabase" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "=== PASSO 1: Login no Supabase ===" -ForegroundColor Cyan
Write-Host "Execute o seguinte comando em um terminal interativo:" -ForegroundColor Yellow
Write-Host "  supabase login" -ForegroundColor White
Write-Host ""
Write-Host "Isso abrirá seu navegador para autenticação." -ForegroundColor Gray
Write-Host ""

$login = Read-Host "Já fez login? (S/N)"
if ($login -ne "S" -and $login -ne "s") {
    Write-Host "Por favor, execute 'supabase login' primeiro e depois rode este script novamente." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "=== PASSO 2: Link do Projeto ===" -ForegroundColor Cyan
Write-Host "Project ID encontrado no config: cqhxonfryowaiicgwuac" -ForegroundColor Gray
Write-Host ""
Write-Host "Agora vamos fazer o link do projeto..." -ForegroundColor Yellow

# Tentar fazer o link
Write-Host ""
Write-Host "Executando: supabase link --project-ref cqhxonfryowaiicgwuac" -ForegroundColor Cyan
supabase link --project-ref cqhxonfryowaiicgwuac

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✓ Projeto linkado com sucesso!" -ForegroundColor Green
    Write-Host ""
    Write-Host "=== PASSO 3: Deploy das Edge Functions ===" -ForegroundColor Cyan
    Write-Host ""
    
    $deploy = Read-Host "Deseja fazer deploy das funções corrigidas agora? (S/N)"
    if ($deploy -eq "S" -or $deploy -eq "s") {
        Write-Host ""
        Write-Host "Fazendo deploy de generate-pdf..." -ForegroundColor Yellow
        supabase functions deploy generate-pdf
        
        Write-Host ""
        Write-Host "Fazendo deploy de get-billing-document..." -ForegroundColor Yellow
        supabase functions deploy get-billing-document
        
        Write-Host ""
        Write-Host "✓ Deploy concluído!" -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "Para fazer deploy manualmente, execute:" -ForegroundColor Yellow
        Write-Host "  supabase functions deploy generate-pdf" -ForegroundColor White
        Write-Host "  supabase functions deploy get-billing-document" -ForegroundColor White
    }
} else {
    Write-Host ""
    Write-Host "✗ Erro ao fazer link do projeto." -ForegroundColor Red
    Write-Host "Tente executar manualmente:" -ForegroundColor Yellow
    Write-Host "  supabase link --project-ref cqhxonfryowaiicgwuac" -ForegroundColor White
}

Write-Host ""
Write-Host "=== Concluído ===" -ForegroundColor Cyan

