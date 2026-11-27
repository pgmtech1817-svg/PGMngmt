$ErrorActionPreference = 'Stop'

$services = @(
    @{ Name = 'auth-service'; Path = 'D:\PGMngmt\support-portal\backend-services\auth-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\auth-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:SPRING_DATASOURCE_URL='jdbc:mysql://localhost:3306/auth_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true'; `$env:SPRING_DATASOURCE_USERNAME='root'; `$env:SPRING_DATASOURCE_PASSWORD='root'; `$env:JWT_SECRET='local-development-secret-change-me-256-bit-minimum'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'pg-service'; Path = 'D:\PGMngmt\support-portal\backend-services\pg-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\pg-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:SPRING_DATASOURCE_URL='jdbc:mysql://localhost:3306/pg_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true'; `$env:SPRING_DATASOURCE_USERNAME='root'; `$env:SPRING_DATASOURCE_PASSWORD='root'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'occupant-service'; Path = 'D:\PGMngmt\support-portal\backend-services\occupant-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\occupant-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'payment-service'; Path = 'D:\PGMngmt\support-portal\backend-services\payment-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\payment-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'notification-service'; Path = 'D:\PGMngmt\support-portal\backend-services\notification-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\notification-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'scheduler-service'; Path = 'D:\PGMngmt\support-portal\backend-services\scheduler-service'; Command = "Set-Location 'D:\PGMngmt\support-portal\backend-services\scheduler-service'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:KAFKA_ENABLED='false'; mvn spring-boot:run" },
    @{ Name = 'frontend'; Path = 'D:\PGMngmt\support-portal\frontend'; Command = "Set-Location 'D:\PGMngmt\support-portal\frontend'; `$env:REACT_APP_AUTH_URL='http://localhost:4000/api'; `$env:REACT_APP_PG_URL='http://localhost:4001/api'; npm start" }
)

mysql -uroot -proot -e "CREATE DATABASE IF NOT EXISTS auth_db; CREATE DATABASE IF NOT EXISTS pg_db;" | Out-Null

foreach ($svc in $services) {
    Start-Process powershell.exe -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $svc.Command) | Out-Null
    Write-Host "Started $($svc.Name)" -ForegroundColor Green
}

Write-Host 'All local services launched.' -ForegroundColor Cyan
Write-Host 'Auth health: http://localhost:4000/actuator/health' -ForegroundColor Cyan
Write-Host 'PG health: http://localhost:4001/actuator/health' -ForegroundColor Cyan
Write-Host 'Occupant: http://localhost:4002' -ForegroundColor Cyan
Write-Host 'Payment: http://localhost:4003' -ForegroundColor Cyan
Write-Host 'Notification: http://localhost:4004' -ForegroundColor Cyan
Write-Host 'Scheduler: http://localhost:4005' -ForegroundColor Cyan
Write-Host 'Frontend: http://localhost:3000' -ForegroundColor Cyan
