# Guía de Despliegue — Apolonia (Sistema para Clínicas Dentales)

Esta guía cubre las **3 formas más rápidas** de poner en marcha Apolonia:

1. **Inicialización rápida de la Base de Datos** (1 solo script maestro idempotente).
2. **Despliegue 100% gratuito en la nube para pruebas** (**Neon + Render + Vercel** con HTTPS real).
3. **Despliegue profesional Todo-en-Uno con Docker Compose** (servidor propio / VPS con HTTPS automático por Caddy).

> **Importante para el Agente de Voz Apolonia:** Chrome y Edge exigen **HTTPS (`https://`)** para permitir el micrófono fuera de `localhost`. Tanto la opción en nube gratuita (Vercel + Render) como Docker Compose con `--profile https` (Caddy) incluyen HTTPS automático.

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

## 2. Despliegue 100% Gratuito en la Nube para Pruebas (Neon + Render + Vercel)

Ideal para probar Apolonia desde celular, tablet y computadora con HTTPS real sin pagar servidor.

### Paso 1 — Subir el código a GitHub
Asegúrate de tener el repositorio en GitHub (puede ser privado). `.gitignore` ya protege `.env`, `target/`, `node_modules/` y `uploads/`.

### Paso 2 — Base de Datos gratuita en Neon (`neon.tech`)
1. Crea una cuenta gratuita en [neon.tech](https://neon.tech) y crea un proyecto (PostgreSQL 17/18).
2. Copia la cadena de conexión `postgresql://USER:PASSWORD@HOST/neondb?sslmode=require`.
3. Inicializa la base ejecutando:
   ```powershell
   .\database\scripts\init_db.ps1 -DatabaseUrl "postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
   ```
   *(Agrega `-IncludeDemo` si quieres cargar los 3 pacientes de demostración, o pega el contenido de `database/init_complete.sql` en el SQL Editor de Neon.)*

### Paso 3 — Backend gratis en Render (`render.com`)
1. Entra a [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** (detecta automáticamente `render.yaml`) o **New → Web Service** eligiendo:
   - **Runtime:** Docker
   - **Root Directory:** `backend`
   - **Dockerfile Path:** `./Dockerfile`
   - **Health Check Path:** `/api/health`
   - **Plan:** Free
2. Configura las variables de entorno en Render:
   | Variable | Valor de ejemplo |
   | :--- | :--- |
   | `DB_URL` | `jdbc:postgresql://ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require` |
   | `DB_USERNAME` | usuario de Neon |
   | `DB_PASSWORD` | contraseña de Neon |
   | `JWT_SECRET` | clave aleatoria larga (64+ caracteres) |
   | `CORS_ALLOWED_ORIGINS` | `https://tu-app.vercel.app` *(se actualiza tras el Paso 4)* |
   | `UPLOADS_DIR` | `/app/uploads` |
   | `TZ` | `America/Mexico_City` |
3. Cuando termine el build, verifica `https://<tu-backend>.onrender.com/api/health` (debe responder JSON con estado `ok`).

### Paso 4 — Frontend gratis en Vercel (`vercel.com`)
1. Entra a [vercel.com](https://vercel.com) → **Add New → Project** e importa tu repositorio de GitHub.
2. Configura:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` (`frontend/vercel.json` ya resuelve las rutas SPA)
   - **Environment Variable:**
     - `VITE_API_URL` = `https://<tu-backend>.onrender.com/api`
3. Haz clic en **Deploy** → obtendrás `https://<tu-app>.vercel.app`.

### Paso 5 — Vincular CORS
Regresa a Render → **Environment** → actualiza `CORS_ALLOWED_ORIGINS` con la URL exacta de Vercel (`https://<tu-app>.vercel.app`, sin `/` final) y guarda para reiniciar el backend.

> **Notas del plan gratuito:** Render Free duerme el backend tras 15 min de inactividad (la primera carga tarda ~30–50 s en despertar) y su disco `/app/uploads` es efímero al reiniciar. Para uso real en clínica, pasa a un plan con disco persistente o usa la Opción 3 (VPS con Docker Compose).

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
