#!/usr/bin/env bash
# =============================================================================
# Compila el frontend de Apolonia y genera deploy/apolonia-hostinger-dist.zip
# listo para subir al subdominio apolonia.muluctech.com en Hostinger.
# Uso: ./scripts/build-hostinger.sh [https://apolonia-dental-api.onrender.com/api]
# =============================================================================
set -euo pipefail

API_URL="${1:-https://apolonia-dental-api.onrender.com/api}"
API_URL="${API_URL%/}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND_DIR="$REPO_ROOT/frontend"
DIST_DIR="$FRONTEND_DIR/dist"
ZIP_PATH="$REPO_ROOT/deploy/apolonia-hostinger-dist.zip"

echo "=== Apolonia — Compilación Frontend para Hostinger (apolonia.muluctech.com) ==="
echo "API Backend (VITE_API_URL): $API_URL"

cd "$FRONTEND_DIR"
[ -d node_modules ] || npm ci
VITE_API_URL="$API_URL" npm run build

test -f "$DIST_DIR/index.html"
test -f "$DIST_DIR/.htaccess"

mkdir -p "$REPO_ROOT/deploy"
rm -f "$ZIP_PATH"
(cd "$DIST_DIR" && zip -rq "$ZIP_PATH" . .htaccess)

echo "Paquete listo: $ZIP_PATH"
echo "Súbelo y extráelo en el public_html del subdominio apolonia.muluctech.com en Hostinger."
