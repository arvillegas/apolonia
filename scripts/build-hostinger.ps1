<#
.SYNOPSIS
    Compila el frontend de Apolonia y genera un paquete ZIP listo para subir a Hostinger (apolonia.muluctech.com).
.DESCRIPTION
    Inyecta VITE_API_URL apuntando al backend en Render, compila Vite (incluyendo .htaccess para SPA + HTTPS)
    y empaqueta el contenido de frontend/dist/ en deploy/apolonia-hostinger-dist.zip.
.EXAMPLE
    .\scripts\build-hostinger.ps1
.EXAMPLE
    .\scripts\build-hostinger.ps1 -ApiUrl "https://mi-servicio-apolonia.onrender.com/api"
#>
[CmdletBinding()]
param(
    [string]$ApiUrl = "https://apolonia-dental-api.onrender.com/api"
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$frontendDir = Join-Path $repoRoot "frontend"
$distDir = Join-Path $frontendDir "dist"
$deployDir = Join-Path $repoRoot "deploy"
$zipPath = Join-Path $deployDir "apolonia-hostinger-dist.zip"

# Asegurar Node.js en PATH en Windows
if (-not (Get-Command npm -ErrorAction SilentlyContinue) -and (Test-Path "C:\Program Files\nodejs")) {
    $env:PATH = "C:\Program Files\nodejs;" + $env:PATH
}

$ApiUrl = $ApiUrl.TrimEnd('/')
if (-not $ApiUrl.EndsWith('/api')) {
    Write-Warning "La URL '$ApiUrl' no termina en '/api'. Verifica que coincida con las rutas del backend."
}

Write-Host "=== Apolonia — Compilación Frontend para Hostinger (apolonia.muluctech.com) ===" -ForegroundColor Cyan
Write-Host "API Backend (VITE_API_URL): $ApiUrl" -ForegroundColor Yellow

Push-Location $frontendDir
try {
    $env:VITE_API_URL = $ApiUrl
    if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
        Write-Host "Instalando dependencias npm..." -ForegroundColor Yellow
        npm ci
        if ($LASTEXITCODE -ne 0) { throw "Error instalando dependencias npm." }
    }

    Write-Host "Compilando bundle de producción (tsc + vite build)..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Error compilando el frontend." }
} finally {
    Pop-Location
}

$indexPath = Join-Path $distDir "index.html"
$htaccessPath = Join-Path $distDir ".htaccess"

if (-not (Test-Path $indexPath)) { throw "No se generó frontend/dist/index.html" }
if (-not (Test-Path $htaccessPath)) { throw "No se copió frontend/dist/.htaccess (verifica frontend/public/.htaccess)" }

if (-not (Test-Path $deployDir)) {
    New-Item -ItemType Directory -Path $deployDir | Out-Null
}
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

# Empaquetar con separadores POSIX ('/') para compatibilidad total con Linux/Hostinger File Manager
# e incluir archivos ocultos como .htaccess
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $distPrefix = $distDir.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
    Get-ChildItem -Path $distDir -Recurse -File -Force | ForEach-Object {
        $rel = $_.FullName.Substring($distPrefix.Length).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip,
            $_.FullName,
            $rel,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $zip.Dispose()
}

$sizeKb = [math]::Round((Get-Item $zipPath).Length / 1KB, 1)
Write-Host "`nPaquete listo para Hostinger:" -ForegroundColor Green
Write-Host "  ZIP:       $zipPath ($sizeKb KB)" -ForegroundColor White
Write-Host "  Carpeta:   $distDir" -ForegroundColor White
Write-Host "`nPasos en Hostinger hPanel:" -ForegroundColor Cyan
Write-Host "  1. Crea el subdominio 'apolonia.muluctech.com' y activa SSL (HTTPS)." -ForegroundColor Gray
Write-Host "  2. Abre File Manager -> carpeta de apolonia.muluctech.com (public_html)." -ForegroundColor Gray
Write-Host "  3. Sube 'apolonia-hostinger-dist.zip' y extráelo directamente en la raíz de ese subdominio." -ForegroundColor Gray
Write-Host "  4. Verifica que '.htaccess' e 'index.html' queden en la raíz (no dentro de una subcarpeta)." -ForegroundColor Gray
