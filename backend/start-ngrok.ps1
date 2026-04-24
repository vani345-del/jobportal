# start-ngrok.ps1
# Reads NGROK_AUTHTOKEN from .env and starts ngrok tunnel on port 3000

$envFile = Join-Path $PSScriptRoot ".env"
$ngrokExe = "C:\Users\yandh\AppData\Local\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe"

# Read .env file and extract NGROK_AUTHTOKEN
$token = $null
foreach ($line in Get-Content $envFile) {
    if ($line -match "^NGROK_AUTHTOKEN=(.+)$") {
        $token = $matches[1].Trim()
        break
    }
}

if (-not $token -or $token -eq "your_ngrok_token_here") {
    Write-Host "ERROR: Set NGROK_AUTHTOKEN in backend/.env first" -ForegroundColor Red
    exit 1
}

# Configure token and start tunnel
Write-Host "Configuring ngrok authtoken..." -ForegroundColor Cyan
& $ngrokExe config add-authtoken $token

Write-Host "Starting ngrok tunnel on port 3000..." -ForegroundColor Green
Write-Host "Copy the https URL and set it in SendGrid Event Webhook" -ForegroundColor Yellow
& $ngrokExe http 3000
