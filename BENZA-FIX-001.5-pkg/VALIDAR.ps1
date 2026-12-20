$ErrorActionPreference = "Stop"
Write-Host "==> Validando TypeScript (typecheck)..." -ForegroundColor Cyan
pnpm exec tsc --noEmit
Write-Host "==> Executando testes automatizados..." -ForegroundColor Cyan
pnpm test
Write-Host "Validação finalizada." -ForegroundColor Green
