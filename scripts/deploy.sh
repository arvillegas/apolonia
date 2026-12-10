#!/usr/bin/env bash
# =============================================================================
# Apolonia — Despliegue automatizado con Docker Compose (Linux / macOS / VPS)
# Uso:
#   ./scripts/deploy.sh
#   ./scripts/deploy.sh --https
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_ROOT}"

WITH_HTTPS=false
for arg in "$@"; do
  case "$arg" in
    --https) WITH_HTTPS=true ;;
    *) echo "Opción desconocida: $arg (usa --https para habilitar Caddy SSL)" >&2; exit 1 ;;
  esac
done

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker no está instalado." >&2
  exit 1
fi

if [[ ! -f ".env" ]]; then
  echo "Error: falta '.env'. Copia '.env.example' a '.env' y configura contraseñas reales." >&2
  exit 1
fi

if grep -Eq 'CAMBIA_ESTA_CONTRASENA|CAMBIA_ESTE_SECRETO_JWT' .env; then
  echo "Error: '.env' aún contiene valores de ejemplo (POSTGRES_PASSWORD o JWT_SECRET)." >&2
  exit 1
fi

echo "=== Desplegando Apolonia con Docker Compose ==="
if [[ "${WITH_HTTPS}" == "true" ]]; then
  docker compose --profile https up -d --build
else
  docker compose up -d --build
fi

FRONTEND_PORT="$(grep -E '^FRONTEND_PORT=' .env | head -n1 | cut -d'=' -f2 || true)"
FRONTEND_PORT="${FRONTEND_PORT:-8088}"
HEALTH_URL="http://127.0.0.1:${FRONTEND_PORT}/api/health"

echo "Verificando salud en ${HEALTH_URL}..."
OK=false
for _ in $(seq 1 30); do
  if curl -fsS "${HEALTH_URL}" >/dev/null 2>&1; then
    OK=true
    break
  fi
  sleep 2
done

docker compose ps
if [[ "${OK}" == "true" ]]; then
  echo "Apolonia desplegado y saludable en http://localhost:${FRONTEND_PORT}"
else
  echo "Aviso: los contenedores levantaron pero ${HEALTH_URL} aún no responde 200. Revisa: docker compose logs -f backend" >&2
fi
