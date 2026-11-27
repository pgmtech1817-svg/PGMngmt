param(
  [string]$MySqlPassword = "root",
  [string]$MySqlUser = "root",
  [string]$MySqlHost = "localhost",
  [int]$MySqlPort = 3306,
  [string]$MailHost = "",
  [int]$MailPort = 587,
  [string]$MailUsername = "",
  [string]$MailPassword = "",
  [string]$MailFrom = "",
  [switch]$ExposeDevOtp
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$backendRoot = Join-Path $repoRoot "backend-services"
$databaseRoot = Join-Path $repoRoot "database\mysql\init"

function Start-ServiceWindow {
  param(
    [string]$Name,
    [string]$WorkingDirectory,
    [string]$Command
  )

  $windowCommand = "`$host.UI.RawUI.WindowTitle = '$Name'; $Command"
  Start-Process powershell.exe `
    -WorkingDirectory $WorkingDirectory `
    -ArgumentList @("-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $windowCommand) | Out-Null
  Write-Host "Started $Name" -ForegroundColor Green
}

$mysqlService = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
if (-not $mysqlService) {
  throw "MySQL80 service was not found. Install MySQL Server 8 before running this script."
} elseif ($mysqlService.Status -ne "Running") {
  Write-Host "Starting MySQL80..." -ForegroundColor Yellow
  Start-Service -Name "MySQL80"
  (Get-Service -Name "MySQL80").WaitForStatus("Running", "00:00:30")
}

$mysqlCommand = Get-Command mysql.exe -ErrorAction SilentlyContinue
if (-not $mysqlCommand) {
  throw "mysql.exe was not found on PATH. Add the MySQL bin directory to PATH."
}

$env:MYSQL_PWD = $MySqlPassword
$mysqlArgs = @("--protocol=TCP", "--host=$MySqlHost", "--port=$MySqlPort", "--user=$MySqlUser")

Write-Host "Creating local databases..." -ForegroundColor Yellow
& $mysqlCommand.Source @mysqlArgs -e @"
CREATE DATABASE IF NOT EXISTS auth_db;
CREATE DATABASE IF NOT EXISTS pg_db;
CREATE DATABASE IF NOT EXISTS kyc_db;
CREATE DATABASE IF NOT EXISTS occupant_db;
CREATE DATABASE IF NOT EXISTS payment_db;
CREATE DATABASE IF NOT EXISTS discovery_db;
CREATE DATABASE IF NOT EXISTS maintenance_db;
CREATE DATABASE IF NOT EXISTS food_db;
CREATE DATABASE IF NOT EXISTS notification_db;
CREATE DATABASE IF NOT EXISTS scheduler_db;
"@
if ($LASTEXITCODE -ne 0) {
  Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
  throw "Could not connect to MySQL. Check the host, port, username, and password."
}

function Apply-MySqlScript {
  param([string]$Database, [string]$FileName)
  $scriptPath = Join-Path $databaseRoot $FileName
  if (-not (Test-Path $scriptPath)) {
    throw "Database script not found: $scriptPath"
  }
  Write-Host "Applying $FileName to $Database..." -ForegroundColor Yellow
  Get-Content -Raw -Path $scriptPath | & $mysqlCommand.Source @mysqlArgs $Database
  if ($LASTEXITCODE -ne 0) {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    throw "Failed applying $FileName to $Database."
  }
}

Apply-MySqlScript "auth_db" "01-auth-db.sql"
Apply-MySqlScript "pg_db" "03-pgs.sql"
Apply-MySqlScript "pg_db" "04-seed-pgs.sql"
Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue

$authPath = Join-Path $backendRoot "auth-service"
$pgPath = Join-Path $backendRoot "pg-service"

Start-ServiceWindow "auth-service :4000" $authPath @"
`$env:SPRING_PROFILES_ACTIVE = 'dev'
`$env:SPRING_DATASOURCE_URL = 'jdbc:mysql://localhost:3306/auth_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true'
`$env:SPRING_DATASOURCE_USERNAME = 'root'
`$env:SPRING_DATASOURCE_PASSWORD = '$MySqlPassword'
`$env:JWT_SECRET = 'local-development-secret-change-me-256-bit-minimum'
`$env:MAIL_HOST = '$MailHost'
`$env:MAIL_PORT = '$MailPort'
`$env:MAIL_USERNAME = '$MailUsername'
`$env:MAIL_PASSWORD = '$MailPassword'
`$env:MAIL_FROM = '$MailFrom'
`$env:OTP_EXPOSE_DEV_CODE = '$($ExposeDevOtp.IsPresent.ToString().ToLower())'
mvn spring-boot:run
"@

Start-ServiceWindow "pg-service :4001" $pgPath @"
`$env:SPRING_PROFILES_ACTIVE = 'dev'
`$env:SPRING_DATASOURCE_URL = 'jdbc:mysql://localhost:3306/pg_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true'
`$env:SPRING_DATASOURCE_USERNAME = 'root'
`$env:SPRING_DATASOURCE_PASSWORD = '$MySqlPassword'
mvn spring-boot:run
"@

$serviceDefinitions = @(
  @{ Name = "occupant-service :4002"; Folder = "occupant-service" },
  @{ Name = "payment-service :4003"; Folder = "payment-service" },
  @{ Name = "notification-service :4004"; Folder = "notification-service" },
  @{ Name = "scheduler-service :4005"; Folder = "scheduler-service" }
)

foreach ($service in $serviceDefinitions) {
  $servicePath = Join-Path $backendRoot $service.Folder
  Start-ServiceWindow $service.Name $servicePath @"
`$env:SPRING_PROFILES_ACTIVE = 'dev'
mvn spring-boot:run
"@
}

$frontendPath = Join-Path $repoRoot "frontend"
Start-ServiceWindow "frontend :3000" $frontendPath @"
`$env:REACT_APP_AUTH_URL = 'http://localhost:4000/api'
`$env:REACT_APP_PG_URL = 'http://localhost:4001/api'
npm start
"@

Write-Host "Databases are ready and all local process windows were started." -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "Stop a service by closing its PowerShell window or pressing Ctrl+C there." -ForegroundColor Yellow
