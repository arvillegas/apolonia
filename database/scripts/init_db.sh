#!/usr/bin/env bash
# =============================================================================
# Apolonia — Inicialización de Base de Datos PostgreSQL en un solo paso
# Uso:
#   ./database/scripts/init_db.sh
#   ./database/scripts/init_db.sh --with-demo
#   DATABASE_URL="postgresql://user:pass@host/neondb?sslmode=require" ./database/scripts/init_db.sh
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
INIT_SQL="${REPO_ROOT}/database/init_complete.sql"
DEMO_SQL="${REPO_ROOT}/database/seed_demo_3_pacientes.sql"

INCLUDE_DEMO=false
for arg in "$@"; do
  case "$arg" in
    --with-demo) INCLUDE_DEMO=true ;;
    *) echo "Opción desconocida: $arg (usa --with-demo para cargar 3 pacientes de ejemplo)" >&2; exit 1 ;;
  esac
done

if ! command -v psql >/dev/null 2>&1; then
  echo "Error: 'psql' no está instalado en el PATH." >&2
  exit 1
fi

# Cargar .env si existe en la raíz del proyecto
if [[ -f "${REPO_ROOT}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${REPO_ROOT}/.env"
  set +a
fi

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${POSTGRES_DB:-consultorio_dental}"
DB_USER="${POSTGRES_USER:-postgres}"
if [[ -n "${POSTGRES_PASSWORD:-}" && -z "${PGPASSWORD:-}" ]]; then
  export PGPASSWORD="${POSTGRES_PASSWORD}"
fi

echo "=== Apolonia — Inicialización de Base de Datos ==="

VERIFY_SQL="SELECT 'usuarios' AS tabla, COUNT(*) FROM usuarios_sistema
UNION ALL SELECT 'cie10', COUNT(*) FROM catalogo_cie10
UNION ALL SELECT 'tratamientos', COUNT(*) FROM catalogo_tratamientos
UNION ALL SELECT 'medicamentos', COUNT(*) FROM catalogo_medicamentos
UNION ALL SELECT 'clasif_med', COUNT(*) FROM catalogo_clasificacion_medicamentos
UNION ALL SELECT 'consentimientos_tpl', COUNT(*) FROM catalogo_plantillas_consentimiento
UNION ALL SELECT 'pacientes', COUNT(*) FROM pacientes
ORDER BY tabla;"

if [[ -n "${DATABASE_URL:-}" ]]; then
  echo "Modo URL directa (nube/SSL). Ejecutando init_complete.sql..."
  psql "${DATABASE_URL}" -v ON_ERROR_STOP=1 -f "${INIT_SQL}"
  if [[ "${INCLUDE_DEMO}" == "true" ]]; then
    echo "Cargando datos demo (3 pacientes)..."
    psql "${DATABASE_URL}" -v ON_ERROR_STOP=1 -f "${DEMO_SQL}"
  fi
  echo ""
  echo "Verificación de catálogos y usuario admin:"
  psql "${DATABASE_URL}" -c "${VERIFY_SQL}"
else
  echo "Servidor: ${DB_HOST}:${DB_PORT} | Base: ${DB_NAME} | Usuario: ${DB_USER}"
  EXISTS="$(psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}';")"
  if [[ "${EXISTS}" != "1" ]]; then
    echo "Creando base de datos '${DB_NAME}'..."
    psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${DB_NAME}\" ENCODING 'UTF8';"
  else
    echo "La base de datos '${DB_NAME}' ya existe. Aplicando init_complete.sql de forma idempotente..."
  fi

  psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f "${INIT_SQL}"
  if [[ "${INCLUDE_DEMO}" == "true" ]]; then
    echo "Cargando datos demo (3 pacientes)..."
    psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f "${DEMO_SQL}"
  fi
  echo ""
  echo "Verificación de catálogos y usuario admin:"
  psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -c "${VERIFY_SQL}"
fi

echo ""
echo "Base de datos lista. Usuario inicial: admin (admin@consultorio.local). Recuerda cambiar la contraseña al ingresar."
