<#
.SYNOPSIS
    Inicializa o actualiza la base de datos PostgreSQL de Apolonia en un solo paso.
.DESCRIPTION
    Crea la base de datos si no existe, ejecuta database/init_complete.sql (esquema + catálogos
    maestros + cuenta inicial admin) y opcionalmente carga los 3 pacientes de demostración.
.EXAMPLE
    .\database\scripts\init_db.ps1 -DbHost localhost -DbPort 5433 -DbName consultorio_dental -DbUser postgres
.EXAMPLE
    .\database\scripts\init_db.ps1 -DatabaseUrl "postgresql://user:pass@host/neondb?sslmode=require"
.EXAMPLE
    .\database\scripts\init_db.ps1 -DbPort 5433 -IncludeDemo
#>
[CmdletBinding()]
param(
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [string]$DbHost      = $(if ($env:DB_HOST) { $env:DB_HOST } else { "localhost" }),
    [string]$DbPort      = $(if ($env:DB_PORT) { $env:DB_PORT } else { "5432" }),
    [string]$DbName      = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "consultorio_dental" }),
    [string]$DbUser      = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "postgres" }),
    [string]$DbPassword  = $(if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { $env:PGPASSWORD }),
    [switch]$IncludeDemo
)

$ErrorActionPreference = 'Stop'

# Buscar psql en PATH o en las rutas estándar de PostgreSQL en Windows
$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $psqlCmd) {
    $candidates = @(
        "C:\Program Files\PostgreSQL\18\bin\psql.exe",
        "C:\Program Files\PostgreSQL\17\bin\psql.exe",
        "C:\Program Files\PostgreSQL\16\bin\psql.exe",
        "C:\Program Files\PostgreSQL\15\bin\psql.exe"
    )
    $psqlCmd = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $psqlCmd) {
    throw "No se encontró 'psql'. Instala PostgreSQL Client Tools o agrégalo al PATH."
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$initSql  = Join-Path $repoRoot "database\init_complete.sql"
$demoSql  = Join-Path $repoRoot "database\seed_demo_3_pacientes.sql"

if (-not (Test-Path $initSql)) {
    throw "No se encontró el script maestro: $initSql"
}

Write-Host "=== Apolonia — Inicialización de Base de Datos ===" -ForegroundColor Cyan
Write-Host "psql: $psqlCmd" -ForegroundColor DarkGray

if ($DatabaseUrl) {
    Write-Host "Modo URL directa (nube/SSL). Ejecutando init_complete.sql..." -ForegroundColor Yellow
    & $psqlCmd $DatabaseUrl -v ON_ERROR_STOP=1 -f $initSql
    if ($LASTEXITCODE -ne 0) { throw "Error ejecutando init_complete.sql" }

    if ($IncludeDemo) {
        Write-Host "Cargando datos demo (3 pacientes)..." -ForegroundColor Yellow
        & $psqlCmd $DatabaseUrl -v ON_ERROR_STOP=1 -f $demoSql
        if ($LASTEXITCODE -ne 0) { throw "Error ejecutando seed_demo_3_pacientes.sql" }
    }

    Write-Host "`nVerificación de catálogos y usuario admin:" -ForegroundColor Green
    & $psqlCmd $DatabaseUrl -c "SELECT 'usuarios' AS tabla, COUNT(*) FROM usuarios_sistema UNION ALL SELECT 'cie10', COUNT(*) FROM catalogo_cie10 UNION ALL SELECT 'tratamientos', COUNT(*) FROM catalogo_tratamientos UNION ALL SELECT 'medicamentos', COUNT(*) FROM catalogo_medicamentos UNION ALL SELECT 'clasif_med', COUNT(*) FROM catalogo_clasificacion_medicamentos UNION ALL SELECT 'consentimientos_tpl', COUNT(*) FROM catalogo_plantillas_consentimiento UNION ALL SELECT 'pacientes', COUNT(*) FROM pacientes ORDER BY tabla;"
} else {
    if ($DbPassword) {
        $env:PGPASSWORD = $DbPassword
    }

    Write-Host "Servidor: ${DbHost}:${DbPort} | Base: $DbName | Usuario: $DbUser" -ForegroundColor Yellow

    # Crear base de datos si no existe (conectando a la BD de mantenimiento 'postgres')
    $exists = & $psqlCmd -h $DbHost -p $DbPort -U $DbUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$DbName';"
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo conectar a PostgreSQL en ${DbHost}:${DbPort} como '$DbUser'."
    }
    if (("$exists").Trim() -ne "1") {
        Write-Host "Creando base de datos '$DbName'..." -ForegroundColor Cyan
        & $psqlCmd -h $DbHost -p $DbPort -U $DbUser -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE `"$DbName`" ENCODING 'UTF8';"
        if ($LASTEXITCODE -ne 0) { throw "Error creando la base de datos '$DbName'." }
    } else {
        Write-Host "La base de datos '$DbName' ya existe. Aplicando esquema y catálogos de forma idempotente..." -ForegroundColor DarkCyan
    }

    Write-Host "Ejecutando database/init_complete.sql..." -ForegroundColor Yellow
    & $psqlCmd -h $DbHost -p $DbPort -U $DbUser -d $DbName -v ON_ERROR_STOP=1 -f $initSql
    if ($LASTEXITCODE -ne 0) { throw "Error ejecutando init_complete.sql" }

    if ($IncludeDemo) {
        Write-Host "Cargando datos demo (3 pacientes)..." -ForegroundColor Yellow
        & $psqlCmd -h $DbHost -p $DbPort -U $DbUser -d $DbName -v ON_ERROR_STOP=1 -f $demoSql
        if ($LASTEXITCODE -ne 0) { throw "Error ejecutando seed_demo_3_pacientes.sql" }
    }

    Write-Host "`nVerificación de catálogos y usuario admin:" -ForegroundColor Green
    & $psqlCmd -h $DbHost -p $DbPort -U $DbUser -d $DbName -c "SELECT 'usuarios' AS tabla, COUNT(*) FROM usuarios_sistema UNION ALL SELECT 'cie10', COUNT(*) FROM catalogo_cie10 UNION ALL SELECT 'tratamientos', COUNT(*) FROM catalogo_tratamientos UNION ALL SELECT 'medicamentos', COUNT(*) FROM catalogo_medicamentos UNION ALL SELECT 'clasif_med', COUNT(*) FROM catalogo_clasificacion_medicamentos UNION ALL SELECT 'consentimientos_tpl', COUNT(*) FROM catalogo_plantillas_consentimiento UNION ALL SELECT 'pacientes', COUNT(*) FROM pacientes ORDER BY tabla;"
}

Write-Host "`nBase de datos lista. Usuario inicial: admin (correo: admin@consultorio.local). Recuerda cambiar la contraseña al ingresar." -ForegroundColor Green
