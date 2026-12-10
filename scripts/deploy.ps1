<#
.SYNOPSIS
    Valida .env, construye y despliega Apolonia (PostgreSQL + Backend + Frontend) con Docker Compose.
.EXAMPLE
    .\scripts\deploy.ps1
.EXAMPLE
    .\scripts\deploy.ps1 -WithHttps
#>
[CmdletBinding()]
param(
    [switch]$WithHttps
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $repoRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker no está instalado o no está en el PATH."
}

$envFile = Join-Path $repoRoot ".env"
if (-not (Test-Path $envFile)) {
    throw "Falta el archivo '.env'. Copia '.env.example' como '.env' y configura contraseñas reales antes de desplegar."
}

$envContent = Get-Content $envFile -Raw
if ($envContent -match 'CAMBIA_ESTA_CONTRASENA|CAMBIA_ESTE_SECRETO_JWT') {
    throw "El archivo '.env' todavía tiene valores de ejemplo (POSTGRES_PASSWORD o JWT_SECRET). Cámbialos antes de desplegar."
}

Write-Host "=== Desplegando Apolonia con Docker Compose ===" -ForegroundColor Cyan
if ($WithHttps) {
    docker compose --profile https up -d --build
} else {
    docker compose up -d --build
}
if ($LASTEXITCODE -ne 0) { throw "Error al levantar los contenedores con Docker Compose." }

Write-Host "`nEsperando respuesta de salud del backend..." -ForegroundColor Yellow
$frontendPort = "8088"
if ($envContent -match '(?m)^FRONTEND_PORT=(\d+)') {
    $frontendPort = $Matches[1]
}

$healthUrl = "http://localhost:${frontendPort}/api/health"
$ok = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $resp = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 4
        if ($resp.StatusCode -eq 200) { $ok = $true; break }
    } catch {
        Start-Sleep -Seconds 2
    }
}

docker compose ps
if ($ok) {
    Write-Host "`nApolonia desplegado y saludable en: http://localhost:${frontendPort}" -ForegroundColor Green
} else {
    Write-Warning "Los contenedores están arriba, pero $healthUrl aún no responde 200. Revisa: docker compose logs -f backend"
}
