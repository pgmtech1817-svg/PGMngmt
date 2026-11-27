param(
    [Parameter(Mandatory = $true)]
    [string]$Name,
    [Parameter(Mandatory = $true)]
    [string]$Email,
    [Parameter(Mandatory = $true)]
    [string]$Phone,
    [Parameter(Mandatory = $true)]
    [string]$SuperAdminEmail,
    [string]$AuthUrl = "http://localhost:4000/api",
    [string]$MailHost = $env:MAIL_HOST,
    [int]$MailPort = 587,
    [string]$MailUsername = $env:MAIL_USERNAME,
    [string]$MailPassword = $env:MAIL_PASSWORD,
    [string]$MailFrom = $env:MAIL_FROM
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($MailHost) -or
    [string]::IsNullOrWhiteSpace($MailUsername) -or
    [string]::IsNullOrWhiteSpace($MailPassword) -or
    [string]::IsNullOrWhiteSpace($MailFrom)) {
    throw "SMTP configuration is required: MailHost, MailUsername, MailPassword, and MailFrom."
}

$characters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%".ToCharArray()
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 18
$random.GetBytes($bytes)
$temporaryPassword = -join ($bytes | ForEach-Object { $characters[$_ % $characters.Length] })

$payload = @{
    name = $Name
    email = $Email
    phone = $Phone
    password = $temporaryPassword
    role = "ADMIN"
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod `
        -Uri "$AuthUrl/auth/signup" `
        -Method Post `
        -ContentType "application/json" `
        -Body $payload
} catch {
    throw "Admin account creation failed: $($_.Exception.Message)"
}

$secureMailPassword = ConvertTo-SecureString $MailPassword -AsPlainText -Force
$credential = New-Object System.Management.Automation.PSCredential($MailUsername, $secureMailPassword)
$subject = "PG Management admin account created"
$body = @"
A new PG Management administrator account was created.

Name: $Name
Email: $Email
Phone: $Phone
Temporary password: $temporaryPassword

This password must be changed after the first login. Do not forward this message.
"@

Send-MailMessage `
    -SmtpServer $MailHost `
    -Port $MailPort `
    -UseSsl `
    -Credential $credential `
    -From $MailFrom `
    -To $SuperAdminEmail `
    -Subject $subject `
    -Body $body

Write-Host "Admin account created for $Email." -ForegroundColor Green
Write-Host "Temporary password sent to $SuperAdminEmail." -ForegroundColor Cyan
