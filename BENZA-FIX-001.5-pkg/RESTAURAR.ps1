$ErrorActionPreference = "Stop"
$BackupDir = ".benza-backups\BENZA-FIX-001.5"
if (-not (Test-Path $BackupDir)) {
  Write-Error "Backup não encontrado em $BackupDir"
}
Copy-Item -Path "$BackupDir\*" -Destination "." -Recurse -Force
Write-Host "Arquivos restaurados a partir de $BackupDir" -ForegroundColor Yellow
