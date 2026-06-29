# NEXORA full-stack launcher (Windows).
# Starts the API + AI orchestrator, waits for both to be healthy, then opens
# the desktop app. The desktop .exe is a frontend — it needs these backends
# running on localhost to do anything, so this script brings up the whole
# stack in one go for manual testing.
#
# Usage:  right-click -> Run with PowerShell   (or)   .\start-nexora.ps1

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$api = "http://localhost:4001/health"
$orch = "http://localhost:8000/health"
$exe = Join-Path $root "apps\desktop\release\NEXORA-win-x64\NEXORA.exe"

function Test-Url($url) {
  try { (Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing).StatusCode -eq 200 }
  catch { $false }
}

Write-Host "NEXORA launcher" -ForegroundColor Cyan
Write-Host "Repo: $root`n"

# --- preflight: the exe must be built ---
if (-not (Test-Path $exe)) {
  Write-Host "Desktop app not built yet. Building it now (this takes a minute)..." -ForegroundColor Yellow
  Push-Location $root
  npm run build:desktop
  Pop-Location
}

# --- 1. API service (Express) ---
if (Test-Url $api) {
  Write-Host "API already running on :4001" -ForegroundColor Green
} else {
  Write-Host "Starting API service (:4001)..." -ForegroundColor Yellow
  Start-Process -FilePath "powershell" -ArgumentList @(
    "-NoExit", "-Command",
    "cd '$root'; Write-Host 'NEXORA API'; npm run dev:api"
  ) -WindowStyle Normal
}

# --- 2. AI orchestrator (FastAPI) ---
if (Test-Url $orch) {
  Write-Host "Orchestrator already running on :8000" -ForegroundColor Green
} else {
  $venvPy = Join-Path $root "services\ai-orchestrator\.venv\Scripts\python.exe"
  if (-not (Test-Path $venvPy)) {
    Write-Host "Orchestrator venv missing at $venvPy" -ForegroundColor Red
    Write-Host "Create it: cd services\ai-orchestrator; python -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt" -ForegroundColor Red
  } else {
    Write-Host "Starting AI orchestrator (:8000)..." -ForegroundColor Yellow
    Start-Process -FilePath "powershell" -ArgumentList @(
      "-NoExit", "-Command",
      "cd '$root\services\ai-orchestrator'; Write-Host 'NEXORA Orchestrator'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"
    ) -WindowStyle Normal
  }
}

# --- 3. wait for health ---
Write-Host "`nWaiting for backends to become healthy..." -ForegroundColor Yellow
$deadline = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $deadline) {
  $apiOk = Test-Url $api
  $orchOk = Test-Url $orch
  Write-Host ("  API: {0}   Orchestrator: {1}" -f ($(if($apiOk){'OK'}else{'...'}), $(if($orchOk){'OK'}else{'...'})))
  if ($apiOk -and $orchOk) { break }
  Start-Sleep -Seconds 3
}

if (-not (Test-Url $api)) {
  Write-Host "API never came up — check its window for errors. Launching the app anyway (it'll show 'Backend offline')." -ForegroundColor Red
}

# --- 4. desktop app ---
Write-Host "`nLaunching NEXORA desktop app..." -ForegroundColor Cyan
Start-Process -FilePath $exe

Write-Host "`nDone. The API/orchestrator run in their own windows — close them to stop the backend." -ForegroundColor Green
