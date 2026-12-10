# Guía de Despliegue — Apolonia (Sistema para Clínicas Dentales)

Esta guía cubre las **3 formas más rápidas** de poner en marcha Apolonia:

1. **Inicialización rápida de la Base de Datos** (1 solo script maestro idempotente).
2. **Despliegue en la nube recomendado para pruebas y producción ligera** (**Neon.tech + Render + Hostinger en `https://apolonia.muluctech.com`**, o Vercel como alternativa).
3. **Despliegue profesional Todo-en-Uno con Docker Compose** (servidor propio / VPS con HTTPS automático por Caddy).

> **Importante para el Agente de Voz Apolonia:** Chrome y Edge exigen **HTTPS (`https://`)** para permitir el micrófono fuera de `localhost`. Asegúrate de tener SSL activo en `https://apolonia.muluctech.com` (Hostinger hPanel) y el `.htaccess` generado en `frontend/dist/.htaccess` forzará HTTPS automáticamente.

---

## 1. Crear o Inicializar la Base de Datos (1 solo paso)

El archivo maestro **`database/init_complete.sql`** consolida todo el esquema actualizado (equivalente a `schema.sql` + migraciones `001` a `021`), todos los catálogos maestros (~270 claves CIE-10, medicamentos con clasificación, tratamientos, aseguradoras, procedimientos, antecedentes patológicos, plantillas de consentimientos y configuraciones) y la cuenta inicial de administrador (**sin pacientes ficticios**).

Es **100% idempotente**: puedes ejecutarlo sobre una base nueva o repetirlo sin errores.

### Opción A — Script automático en Windows (PowerShell)
```powershell
# Base local (crea la BD automáticamente si no existe)
.\database\scripts\init_db.ps1 -DbHost localhost -DbPort 5433 -DbName consultorio_dental -DbUser postgres

# Opcional: incluir los 3 pacientes demo con citas, pagos, recetas y odontogramas
.\database\scripts\init_db.ps1 -DbHost localhost -DbPort 5433 -DbName consultorio_dental -DbUser postgres -IncludeDemo

# Contra una BD en la nube (Neon / Supabase / Render) usando URL SSL
.\database\scripts\init_db.ps1 -DatabaseUrl "postgresql://usuario:password@host/neondb?sslmode=require"
```

### Opción B — Script automático en Linux / macOS
```bash
chmod +x database/scripts/init_db.sh
./database/scripts/init_db.sh
# Con datos demo opcionales:
./database/scripts/init_db.sh --with-demo
# Con URL directa en la nube:
DATABASE_URL="postgresql://usuario:password@host/neondb?sslmode=require" ./database/scripts/init_db.sh
```

### Opción C — Comando `psql` directo (o pegando en SQL Editor de Neon/Supabase)
```bash
psql -U postgres -h localhost -p 5432 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/init_complete.sql
```

### Cuenta inicial creada
- **Usuario:** `admin` (o correo `admin@consultorio.local`)
- **Contraseña inicial:** `Muluc2026!`
- **Obligatorio en producción:** cambia la contraseña en cuanto inicies sesión desde **Seguridad / Usuarios**.

---

## 2. Despliegue en la Nube: Neon.tech + Render + Hostinger (`apolonia.muluctech.com`)

Ideal para publicar Apolonia en tu subdominio **`https://apolonia.muluctech.com`** con HTTPS real, base de datos PostgreSQL administrada en Neon y API Java/Spring Boot en Render.

### Paso 1 — Subir el código a GitHub
Asegúrate de subir los cambios al repositorio en GitHub (puede ser privado). `.gitignore` ya protege `.env`, `target/`, `node_modules/`, `uploads/` y `deploy/*.zip`.

### Paso 2 — Base de Datos en Neon (`neon.tech`)
1. Crea tu proyecto/base de datos PostgreSQL en [neon.tech](https://neon.tech) (ej. base `apolonia-db`).
2. Inicializa esquema + catálogos + cuenta `admin` en un solo comando:
   ```powershell
   .\database\scripts\init_db.ps1 -DatabaseUrl "postgresql://USER:PASSWORD@HOST-POOLER/apolonia-db?sslmode=require&channel_binding=require"
   ```
   *(Agrega `-IncludeDemo` al final si deseas cargar también los 3 pacientes de prueba con odontogramas, citas, pagos y recetas.)*

### Paso 3 — Backend API en Render (`render.com`)
1. Entra a [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** (detecta automáticamente `render.yaml`) o **New → Web Service** eligiendo:
   - **Runtime:** Docker
   - **Root Directory:** `backend`
   - **Dockerfile Path:** `./Dockerfile`
   - **Health Check Path:** `/api/health`
   - **Plan:** Free (pruebas) o Starter (producción sin hibernación)
2. Configura estas variables de entorno en Render (las marcadas `sync: false` en `render.yaml` se capturan en el panel de Render, nunca en Git):
   | Variable | Valor |
   | :--- | :--- |
   | `DB_URL` | `jdbc:postgresql://<tu-host-pooler-neon>:5432/apolonia-db?sslmode=require&prepareThreshold=0` |
   | `DB_USERNAME` | tu usuario de Neon (ej. `neondb_owner`) |
   | `DB_PASSWORD` | tu contraseña de Neon |
   | `DB_POOL_MAX` | `5` |
   | `DB_POOL_MIN_IDLE` | `1` |
   | `JWT_SECRET` | generada automáticamente por Render (64+ caracteres) |
   | `CORS_ALLOWED_ORIGINS` | `https://apolonia.muluctech.com` |
   | `UPLOADS_DIR` | `/app/uploads` |
   | `GCAL_REDIRECT_URI` | `https://<tu-servicio>.onrender.com/api/integraciones/google-calendar/callback` |
   | `GCAL_FRONTEND_REDIRECT` | `https://apolonia.muluctech.com` |
   | `TZ` | `America/Mexico_City` |
3. Cuando termine el deploy, abre `https://<tu-servicio>.onrender.com/api/health` y confirma respuesta JSON `{"status":"ok",...}`.

### Paso 4 — Frontend en Hostinger (`https://apolonia.muluctech.com`)
1. En **Hostinger hPanel**:
   - Ve a **Dominios → Subdominios** y crea **`apolonia.muluctech.com`** (Hostinger crea su carpeta `domains/apolonia.muluctech.com/public_html`).
   - Ve a **Seguridad → SSL** y verifica que el certificado SSL (HTTPS) esté **activo** para `apolonia.muluctech.com`.
2. Compila y empaqueta el frontend apuntando a la URL exacta de tu servicio en Render:
   ```powershell
   # Windows PowerShell (ajusta la URL si Render te asignó otro nombre de servicio)
   .\scripts\build-hostinger.ps1 -ApiUrl "https://apolonia-dental-api.onrender.com/api"
   ```
   Esto genera **`deploy/apolonia-hostinger-dist.zip`** con `index.html`, `/assets/*`, logos y **`.htaccess`** (fuerza HTTPS + enrutamiento SPA para `/agendar` y recargas sin 404).
3. En **Hostinger hPanel → Administrador de archivos**:
   - Entra a la carpeta raíz del subdominio (`domains/apolonia.muluctech.com/public_html`) y elimina cualquier `default.php` de bienvenida.
   - Sube **`deploy/apolonia-hostinger-dist.zip`** y haz clic en **Extraer** en la raíz (`.` — verifica que `index.html` y `.htaccess` queden directamente en la raíz, no dentro de una subcarpeta).
4. Abre **`https://apolonia.muluctech.com`** e inicia sesión con `admin` / `Muluc2026!`.

> **Alternativa rápida (Vercel):** Si en algún momento prefieres despliegue automático en Vercel en lugar de Hostinger, importa `frontend/` en Vercel con `VITE_API_URL=https://<tu-servicio>.onrender.com/api` y agrega ese origen a `CORS_ALLOWED_ORIGINS` en Render.

> **Notas del plan gratuito de Render:** Render Free duerme el backend tras 15 min de inactividad (la primera petición tarda ~30–50 s en despertar) y su disco `/app/uploads` es efímero al reiniciar. Para operación diaria en clínica, pasa a un plan con disco persistente o usa la Opción 3 (VPS con Docker Compose).

---

## 3. Despliegue Todo-en-Uno con Docker Compose (Local o VPS de Producción)

Incluye **PostgreSQL 18** (con volumen persistente `apolonia_pgdata` y carga automática de `init_complete.sql` en el primer arranque), **Backend Spring Boot** (con volumen persistente `apolonia_uploads`) y **Frontend Nginx** (con proxy `/api` sin CORS).

### Paso 1 — Crear archivo `.env`
```bash
cp .env.example .env
```
Edita `.env` y reemplaza obligatoriamente:
- `POSTGRES_PASSWORD` (contraseña fuerte)
- `JWT_SECRET` (mínimo 64 caracteres aleatorios; en Linux: `openssl rand -base64 48`)
- `CORS_ALLOWED_ORIGINS` (tu dominio o URL real)
- `APOLONIA_DOMAIN` (si activarás HTTPS con Caddy)

### Paso 2 — Levantar el stack
- **En Windows:**
  ```powershell
  .\scripts\deploy.ps1
  ```
- **En Linux / VPS (sin dominio todavía, HTTP en `FRONTEND_PORT`):**
  ```bash
  chmod +x scripts/deploy.sh
  ./scripts/deploy.sh
  ```
- **En VPS con dominio propio y HTTPS automático (Let's Encrypt con Caddy):**
  Asegúrate de apuntar el registro DNS `A` de tu dominio a la IP del VPS y abrir puertos `80` y `443`, luego ejecuta:
  ```bash
  ./scripts/deploy.sh --https
  ```

### Comandos útiles de operación
```bash
# Ver estado y logs en vivo
docker compose ps
docker compose logs -f backend

# Actualizar tras un git pull (conserva BD y archivos subidos)
git pull
docker compose up -d --build
```

---

## 4. Respaldos y Seguridad Recomendada

### Respaldo diario de Base de Datos y Archivos Clínicos
```bash
# Respaldo comprimido de PostgreSQL (Docker Compose)
docker exec apolonia-postgres pg_dump -U apolonia_user -Fc consultorio_dental > backup_apolonia_$(date +%F).dump

# Respaldo de fotos, radiografías y logos (volumen apolonia_uploads)
docker run --rm -v apolonia_uploads:/data -v "$(pwd)":/backup alpine tar czf /backup/uploads_$(date +%F).tar.gz -C /data .
```

### Restauración de respaldo PostgreSQL
```bash
docker exec -i apolonia-postgres pg_restore -U apolonia_user -d consultorio_dental --clean --if-exists < backup_apolonia_YYYY-MM-DD.dump
```

### Checklist antes de abrir a clínica real
- [ ] `JWT_SECRET` único de al menos 64 caracteres aleatorios.
- [ ] Contraseña de `admin` cambiada tras el primer inicio de sesión.
- [ ] Sitio servido exclusivamente por **HTTPS** (necesario para seguridad y Agente de Voz).
- [ ] Volumen persistente activo para PostgreSQL (`apolonia_pgdata`) y archivos clínicos (`apolonia_uploads`).
- [ ] Respaldo automático diario configurado (cron / snapshot del proveedor).
