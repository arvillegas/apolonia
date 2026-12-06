# Tutorial Paso a Paso: Cómo Ejecutar Muluc Clinic EHR en tu Computadora Local (Windows)

Esta guía te lleva paso a paso para levantar la aplicación completa del consultorio dental **Muluc Clinic EHR** (**PostgreSQL + Spring Boot + React**) en tu equipo local.

---

## 1. Requisitos previos

En tu equipo ya cuentas con **Java (JDK 17 / OpenJDK 25)** y **PostgreSQL 18** instalados (y el proyecto ya incluye **Maven Wrapper `mvnw.cmd`**, por lo que **no necesitas instalar Maven**).

| Herramienta | Estado / Versión recomendada | Verificación en PowerShell |
|---|---|---|
| **Java JDK** | JDK 17, 21 o 25 LTS *(ya instalado)* | `java -version` |
| **PostgreSQL** | 14+ *(PostgreSQL 18 activo)* | `psql --version` |
| **Node.js + npm** | Node.js 20 o 22 LTS | `node -v` y `npm -v` |

### Si aún no tienes Node.js instalado
Instálalo en 1 minuto con cualquiera de estas dos opciones:

- **Opción A (PowerShell con winget — recomendada):**
  ```powershell
  winget install OpenJS.NodeJS.LTS
  ```
- **Opción B (Instalador oficial):** Descarga la versión **LTS** desde https://nodejs.org y ejecuta el instalador.

> Después de instalar Node.js, **cierra y vuelve a abrir PowerShell** (o tu terminal) y confirma con `node -v` y `npm -v`.

---

## 2. Crear la base de datos en PostgreSQL y cargar los datos iniciales

Abre una terminal **PowerShell** en la raíz del proyecto:

```powershell
cd "c:\Users\Ron\OneDrive\Documents\projects\muluctech\consultorio"
```

Si `psql` no está en tu `PATH`, agrégalo temporalmente para PostgreSQL 18:

```powershell
$env:Path += ";C:\Program Files\PostgreSQL\18\bin"
```

### Paso 2.1 — Crear la base de datos `consultorio_dental`
*(Te pedirá la contraseña del usuario `postgres` que definiste al instalar PostgreSQL. Nota: tu servicio `postgresql-x64-18` escucha en el puerto **5433** porque PostgreSQL 15 reservó el 5432)*:

```powershell
createdb -U postgres -h localhost -p 5433 consultorio_dental
```

> **Alternativa con pgAdmin 4:** Clic derecho en *Databases* (en el servidor PostgreSQL 18 / puerto 5433) → *Create* → *Database...* → nombre `consultorio_dental` → *Save*.

### Paso 2.2 — Ejecutar el esquema (`schema.sql`)

```powershell
psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/schema.sql
```

Esto crea:
- La extensión `btree_gist` (para evitar citas solapadas del mismo odontólogo)
- 11 tipos `ENUM`
- 14 tablas relacionales con llaves foráneas, triggers e índices
- 3 vistas (`v_agenda_citas`, `v_resumen_financiero_presupuestos`, `v_resumen_clinico_pacientes`)

### Paso 2.3 — Cargar los datos de prueba (`seed.sql`)

```powershell
psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/seed.sql
```

> **¿Ya habías creado tu base de datos antes de las últimas mejoras?** No borres tus datos: aplica únicamente las migraciones incrementales:
> ```powershell
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/001_add_auth_security.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/002_add_catalogos.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/003_add_google_calendar.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/004_add_whatsapp.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/005_add_agenda_publica.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/006_add_odontograma.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/007_add_clinico_postop_cancer.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/008_add_urgencia_sintoma.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/009_add_catalogo_aseguradoras.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/010_add_catalogo_antecedentes_patologicos.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/011_fix_utf8_acentos_catalogos.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/012_add_anamnesis_habitos_signos_clasif_med.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/013_add_catalogo_procedimientos.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/014_add_odontograma_historial.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/015_add_receta_completa_config_clinica.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/016_add_tratamiento_herramienta_activa.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/017_add_catalogo_cie10.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/018_add_consentimientos_y_logo_clinica.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/019_add_plantilla_receta.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/020_link_medicamentos_clasificacion.sql
> psql -U postgres -h localhost -p 5433 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/migrations/021_add_alergia_medicamento_id.sql
> ```

### Paso 2.4 — Cuentas iniciales de acceso (Multi-Odontólogo)

Todas las cuentas de prueba iniciales usan la contraseña **`Muluc2026!`** (almacenada con hash **BCrypt** en `usuarios_sistema`):

| Usuario | Correo | Rol | Permisos principales |
|---|---|---|---|
| `dra.mendoza` | `dra.mendoza@consultorio.local` | `odontologo` | Expedientes, anamnesis, consultas, recetas, planes, citas y pagos |
| `dr.herrera` | `dr.herrera@consultorio.local` | `especialista` | Igual que odontólogo (especialidad Endodoncia) |
| `recepcion` | `recepcion@consultorio.local` | `recepcionista` | Alta de pacientes, agenda de citas, pagos y archivos (sin diagnóstico/recetas) |
| `admin` | `admin@consultorio.local` | `administrador` | Acceso total + crear nuevos odontólogos/usuarios + bitácora de auditoría |

### Paso 2.5 — Confirmar que los datos se cargaron correctamente

```powershell
psql -U postgres -h localhost -p 5433 -d consultorio_dental -c "SELECT numero_expediente, paciente_nombre, alergias_activas FROM v_resumen_clinico_pacientes;"
```

Deberías ver los 3 pacientes de prueba (`EXP-2026-0001`, `EXP-2026-0002`, `EXP-2026-0003`).

---

## 3. Ejecutar el Backend (Spring Boot)

Abre una terminal **PowerShell #1** dentro de la carpeta `backend`:

```powershell
cd "c:\Users\Ron\OneDrive\Documents\projects\muluctech\consultorio\backend"
```

### Configurar la contraseña de PostgreSQL
Por defecto, `backend/src/main/resources/application.yml` usa:
- **URL:** `jdbc:postgresql://localhost:5433/consultorio_dental`
- **Usuario:** `postgres`
- **Contraseña:** `postgres`

Si tu contraseña de `postgres` es diferente, defínela en la sesión antes de arrancar Spring Boot (sin modificar archivos del repositorio):

```powershell
$env:DB_PASSWORD="TU_CONTRASENA_DE_POSTGRES"
```

*(También puedes sobreescribir `DB_URL` o `DB_USERNAME` si usas otro puerto o usuario).*

### Arrancar el servidor Spring Boot

```powershell
.\mvnw.cmd spring-boot:run
```

> La primera vez descargará Maven y las dependencias de Spring Boot (1–2 minutos). Las siguientes veces arrancará en pocos segundos.

### Verificar que la API esté respondiendo
Abre en tu navegador o ejecuta en otra terminal:
- http://localhost:8080/api/health → debe devolver `{"status":"UP","service":"muluc-clinic-ehr"}`
- http://localhost:8080/api/pacientes → debe listar los pacientes en formato JSON

---

## 4. Ejecutar el Frontend (React + Vite + Tailwind CSS)

Deja corriendo la terminal #1 (Spring Boot) y abre una **PowerShell #2** en la carpeta `frontend`:

```powershell
cd "c:\Users\Ron\OneDrive\Documents\projects\muluctech\consultorio\frontend"
```

### Paso 4.1 — Instalar dependencias (solo la primera vez)

```powershell
npm install
```

### Paso 4.2 — Iniciar el servidor de desarrollo

```powershell
npm run dev
```

Verás en consola algo como:
```text
VITE v6.x  ready in 300 ms
➜  Local:   http://localhost:5173/
```

---

## 5. Abrir y probar la aplicación en el navegador

Abre **http://localhost:5173** en Chrome, Edge o Firefox.

### Recorrido rápido recomendado para validar todo el flujo:
1. **Panel principal y KPIs:** Verifica el logo oficial de **Muluc Tech**, el selector bilingüe **ES | EN**, los indicadores (pacientes, citas, consultas, saldo pendiente) y los 3 pacientes cargados desde PostgreSQL.
2. **Nuevo Paciente:** Haz clic en **+ Nuevo Paciente**, registra un paciente con alergia inicial y comprueba que se asigna automáticamente el folio `EXP-2026-0004` y persiste al recargar la página (`F5`).
3. **Historial y Evolución:** Selecciona un paciente, edita su anamnesis/banderas médicas y agrega una nueva nota de evolución con diagnóstico, pieza dental (FDI) y presión arterial.
4. **Citas y validación anti-solapamiento:** En la pestaña **Citas**, agenda una cita y luego intenta agendar otra con el mismo odontólogo en un horario que se cruce: PostgreSQL bloqueará la doble reserva y la app mostrará un aviso claro.
5. **Planes de tratamiento y pagos:** En **Planes y Pagos**, crea un plan con ítems del catálogo (genera el presupuesto automáticamente), marca un ítem como completado y registra un abono para ver cómo baja el saldo pendiente en tiempo real.
6. **Recetas y archivos clínicos:** En **Recetas y Archivos**, emite una receta médica y sube una imagen (radiografía/foto) o PDF; luego haz clic en el botón de descarga para abrirlo directamente desde Spring Boot.

---

## 6. Compilar para producción (opcional)

- **Empaquetar Backend (JAR ejecutable):**
  ```powershell
  cd backend
  .\mvnw.cmd clean package -DskipTests
  java -jar target/consultorio-dental-api-1.0.0.jar
  ```
- **Compilar Frontend (archivos estáticos en `frontend/dist`):**
  ```powershell
  cd frontend
  npm run build
  ```

---

## 7. Solución de problemas frecuentes

| Problema | Causa probable | Solución |
|---|---|---|
| `password authentication failed for user "postgres"` | La contraseña de PostgreSQL no coincide con `postgres` | Ejecuta `$env:DB_PASSWORD="tu_clave"` antes de `.\mvnw.cmd spring-boot:run`, o edita `backend/src/main/resources/application.yml`. |
| `connection to server at "localhost", port 5432 failed` | El servicio de PostgreSQL está detenido | Abre `services.msc` (o ejecuta `Start-Service postgresql-x64-18` en PowerShell como Administrador). |
| `Port 8080 was already in use` | Otro programa usa el puerto 8080 | Arranca el backend en otro puerto (`$env:SERVER_PORT=8081; .\mvnw.cmd spring-boot:run`) y ajusta `target` en `frontend/vite.config.ts`. |
| `npm` no se reconoce como comando | Node.js no está instalado o falta reiniciar la terminal | Instala Node.js LTS (`winget install OpenJS.NodeJS.LTS`) y abre una nueva ventana de PowerShell. |
| Error `409 Conflict` al agendar cita | El odontólogo ya tiene otra cita activa en ese rango horario | Es el comportamiento esperado por la restricción `excl_citas_solapadas_odontologo` de PostgreSQL; elige otro horario u otro odontólogo. |
