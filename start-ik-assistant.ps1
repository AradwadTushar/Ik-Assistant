param(
  [switch]$Tunnel
)

$ErrorActionPreference = "Stop"
Write-Host "Starting Norheim Chronicle (IK-Assistant)..." -ForegroundColor Yellow

if (-not (Test-Path ".next")) {
  Write-Host "Building production bundle..." -ForegroundColor Cyan
  npm run build
}

$serverJob = Start-Job -ScriptBlock {
  Set-Location $using:PWD
  npm run start
}

Start-Sleep -Seconds 3
Write-Host "Local URL: http://localhost:3000" -ForegroundColor Green

if ($Tunnel) {
  if (Get-Command cloudflared -ErrorAction SilentlyContinue) {
    Write-Host "Launching Cloudflare Quick Tunnel for mobile access..." -ForegroundColor Cyan
    cloudflared tunnel --url http://localhost:3000
  } else {
    Write-Host "cloudflared is not installed on PATH. Install Cloudflare Tunnel (winget install Cloudflare.cloudflared) or access http://localhost:3000 on your LAN." -ForegroundColor Red
  }
} else {
  Write-Host "Press Ctrl+C to stop server. Tip: run .\start-ik-assistant.ps1 -Tunnel for live mobile access." -ForegroundColor Gray
  Receive-Job -Job $serverJob -Wait
}
