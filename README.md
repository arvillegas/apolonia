# Muluc Clinic EHR — Consultorio Dental (PostgreSQL + Spring Boot + React)

Aplicación web full-stack para la gestión integral de un consultorio dental, diseñada con la identidad visual de **Muluc Tech** (`Muluc Clinic EHR`) y respaldada por un esquema relacional normalizado en **PostgreSQL**.

## Módulos incluidos

- **Pacientes y personal:** Expedientes únicos (`EXP-YYYY-NNNN`), búsqueda instantánea, datos de contacto, aseguradora y borrado lógico.
- **Historial clínico y evolución:** Anamnesis base, banderas de riesgo (diabetes, hipertensión, cardiopatía, coagulación, embarazo), alergias activas y notas de evolución con signos vitales (`JSONB`) y código CIE-10.
- **Agenda de citas:** Control de estados y prevención atómica de citas solapadas por odontólogo (`EXCLUDE USING gist` en PostgreSQL).
- **Planes de tratamiento, presupuestos y pagos:** Catálogo de procedimientos, avance por pieza dental (FDI), presupuestos con cálculo de saldo pendiente y registro de abonos.
- **Recetas médicas y archivos clínicos:** Prescripciones con posología detallada y carga/descarga de radiografías, fotografías y consentimientos informados.
- **Interfaz bilingüe (ES | EN):** Diseño oscuro obsidian/cyan de Muluc Clinic EHR con el logotipo oficial de Muluc Tech.

## Estructura del proyecto

- [database/schema.sql](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/database/schema.sql) — Esquema DDL completo en PostgreSQL (14 tablas, 11 enums, triggers, índices y 3 vistas).
- [database/seed.sql](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/database/seed.sql) — Datos de prueba realistas.
- [backend/](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/pom.xml) — API REST en **Spring Boot 3.5 + JDBC (`JdbcClient`) + PostgreSQL** con Maven Wrapper (`mvnw.cmd`).
- [frontend/](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/frontend/package.json) — Interfaz web en **React + TypeScript + Vite + Tailwind CSS** con el logotipo oficial en `frontend/public/muluc-logo.jpg`.
- [docs/database.md](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/docs/database.md) — Diagrama Entidad-Relación (Mermaid), diccionario de tablas y consultas SQL de ejemplo.
- [docs/TUTORIAL_LOCAL.md](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/docs/TUTORIAL_LOCAL.md) — **Tutorial completo paso a paso para ejecutar todo en tu computadora local**.

## Inicio rápido

Consulta la guía detallada en [docs/TUTORIAL_LOCAL.md](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/docs/TUTORIAL_LOCAL.md), o ejecuta:

```powershell
# 1. Crear BD y cargar esquema + datos de prueba
createdb -U postgres consultorio_dental
psql -U postgres -d consultorio_dental -f database/schema.sql
psql -U postgres -d consultorio_dental -f database/seed.sql

# 2. Backend (Terminal 1)
cd backend
$env:DB_PASSWORD="tu_password_postgres"
.\mvnw.cmd spring-boot:run

# 3. Frontend (Terminal 2)
cd frontend
npm install
npm run dev
```

Luego abre **http://localhost:5173** en tu navegador.
