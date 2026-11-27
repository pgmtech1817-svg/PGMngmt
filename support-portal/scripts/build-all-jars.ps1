$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendRoot = Join-Path $repoRoot 'backend-services'
$services = @(
  'auth-service',
  'pg-service',
  'occupant-service',
  'payment-service',
  'notification-service',
  'scheduler-service'
)

foreach ($service in $services) {
  $servicePath = Join-Path $backendRoot $service
  Write-Host "Testing and building $service..." -ForegroundColor Cyan

  Push-Location $servicePath
  try {
    & mvn --batch-mode --no-transfer-progress clean verify
    if ($LASTEXITCODE -ne 0) {
      throw "Maven failed for $service with exit code $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }

  Get-ChildItem -Path (Join-Path $servicePath 'target\*.jar') |
    ForEach-Object { Write-Host "Built $($_.FullName)" -ForegroundColor Green }
}
