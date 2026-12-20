$ErrorActionPreference = "Stop"
$BackupDir = ".benza-backups\BENZA-FIX-001.5"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

Write-Host "==> Criando backup dos arquivos que serão sobrescritos..." -ForegroundColor Cyan
Get-ChildItem -Path "$PSScriptRoot\files" -Recurse -File | ForEach-Object {
  $RelPath = $_.FullName.Substring("$PSScriptRoot\files\".Length)
  if (Test-Path $RelPath) {
    $DestBackup = Join-Path $BackupDir $RelPath
    New-Item -ItemType Directory -Force -Path (Split-Path $DestBackup) | Out-Null
    Copy-Item -Path $RelPath -Destination $DestBackup -Force
  }
}

Write-Host "==> Aplicando arquivos do BENZA-FIX-001.5..." -ForegroundColor Cyan
Copy-Item -Path "$PSScriptRoot\files\*" -Destination "." -Recurse -Force
Write-Host "Instalação concluída. Backup salvo em $BackupDir" -ForegroundColor Green
