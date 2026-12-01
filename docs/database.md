# Documentación de la Base de Datos — Consultorio Dental

Este documento describe el diseño relacional, el diagrama Entidad-Relación (ER), las reglas de integridad y las consultas clave del esquema PostgreSQL ubicado en [schema.sql](file:///c:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/database/schema.sql).

---

## Diagrama Entidad-Relación (ER)

```mermaid
erDiagram
    PERSONAL ||--o{ CITAS : "atiende"
    PERSONAL ||--o{ CONSULTAS_EVOLUCION : "registra"
    PERSONAL ||--o{ PLANES_TRATAMIENTO : "diseña"
    PERSONAL ||--o{ PRESUPUESTOS : "emite"
    PERSONAL ||--o{ RECETAS_MEDICAS : "prescribe"

    PACIENTES ||--|| HISTORIALES_CLINICOS : "tiene"
    PACIENTES ||--o{ ALERGIAS_PACIENTE : "registra"
    PACIENTES ||--o{ CITAS : "agenda"
    PACIENTES ||--o{ CONSULTAS_EVOLUCION : "recibe"
    PACIENTES ||--o{ PLANES_TRATAMIENTO : "tiene"
    PACIENTES ||--o{ PRESUPUESTOS : "recibe"
    PACIENTES ||--o{ PAGOS : "realiza"
    PACIENTES ||--o{ RECETAS_MEDICAS : "recibe"
    PACIENTES ||--o{ ARCHIVOS_CLINICOS : "posee"

    CITAS |o--o| CONSULTAS_EVOLUCION : "origina"
    CITAS ||--o{ PAGOS : "puede_asociar"

    CONSULTAS_EVOLUCION ||--o{ PLAN_TRATAMIENTO_ITEMS : "ejecuta"
    CONSULTAS_EVOLUCION ||--o{ RECETAS_MEDICAS : "genera"
    CONSULTAS_EVOLUCION ||--o{ ARCHIVOS_CLINICOS : "adjunta"

    CATALOGO_TRATAMIENTOS ||--o{ PLAN_TRATAMIENTO_ITEMS : "define"
    PLANES_TRATAMIENTO ||--|{ PLAN_TRATAMIENTO_ITEMS : "contiene"
    PLANES_TRATAMIENTO ||--o{ PRESUPUESTOS : "cotiza"
    PLANES_TRATAMIENTO ||--o{ ARCHIVOS_CLINICOS : "documenta"

    PRESUPUESTOS ||--o{ PAGOS : "cobra"
    RECETAS_MEDICAS ||--|{ RECETA_MEDICAMENTOS : "detalla"

    PERSONAL {
        uuid id PK
        varchar nombre
        varchar apellidos
        rol_personal rol
        varchar especialidad
        varchar cedula_profesional UK
        varchar email UK
        boolean activo
    }

    PACIENTES {
        uuid id PK
        varchar numero_expediente UK
        varchar nombre
        varchar apellidos
        date fecha_nacimiento
        tipo_sexo sexo
        varchar documento_identidad UK
        varchar telefono_principal
        varchar email
        timestamptz eliminado_en
    }

    HISTORIALES_CLINICOS {
        uuid id PK
        uuid paciente_id FK
        text antecedentes_medicos
        text medicamentos_actuales
        boolean es_diabetico
        boolean es_hipertenso
        boolean tiene_problemas_coagulacion
        boolean esta_embarazada
        text alerta_medica
    }

    ALERGIAS_PACIENTE {
        uuid id PK
        uuid paciente_id FK
        tipo_alergia tipo
        varchar sustancia
        severidad_alergia severidad
        boolean activa
    }

    CITAS {
        uuid id PK
        uuid paciente_id FK
        uuid odontologo_id FK
        timestamptz fecha_hora_inicio
        timestamptz fecha_hora_fin
        varchar motivo
        estado_cita estado
        varchar consultorio_sala
    }

    CONSULTAS_EVOLUCION {
        uuid id PK
        uuid paciente_id FK
        uuid cita_id FK
        uuid odontologo_id FK
        timestamptz fecha_consulta
        jsonb signos_vitales
        text diagnostico
        varchar codigo_cie10
        text procedimiento_realizado
        varchar piezas_dentales
    }

    CATALOGO_TRATAMIENTOS {
        uuid id PK
        varchar codigo UK
        varchar nombre
        varchar categoria
        numeric precio_base
        integer duracion_estimada_min
    }

    PLANES_TRATAMIENTO {
        uuid id PK
        varchar folio UK
        uuid paciente_id FK
        uuid odontologo_id FK
        varchar nombre
        estado_plan_tratamiento estado
    }

    PLAN_TRATAMIENTO_ITEMS {
        uuid id PK
        uuid plan_id FK
        uuid tratamiento_id FK
        uuid consulta_id FK
        varchar pieza_dental
        integer cantidad
        numeric precio_unitario
        numeric descuento_porcentaje
        numeric subtotal
        estado_tratamiento_item estado
    }

    PRESUPUESTOS {
        uuid id PK
        varchar folio UK
        uuid plan_id FK
        uuid paciente_id FK
        uuid emitido_por FK
        estado_presupuesto estado
        numeric subtotal
        numeric descuento_adicional
        numeric impuesto
        numeric total
    }

    PAGOS {
        uuid id PK
        varchar folio_recibo UK
        uuid paciente_id FK
        uuid presupuesto_id FK
        uuid cita_id FK
        numeric monto
        metodo_pago metodo_pago
        estado_pago estado
        timestamptz fecha_pago
    }

    RECETAS_MEDICAS {
        uuid id PK
        varchar folio UK
        uuid paciente_id FK
        uuid consulta_id FK
        uuid odontologo_id FK
        timestamptz fecha_emision
        smallint vigencia_dias
    }

    RECETA_MEDICAMENTOS {
        uuid id PK
        uuid receta_id FK
        varchar medicamento
        varchar presentacion
        varchar dosis
        varchar frecuencia
        varchar duracion
    }

    ARCHIVOS_CLINICOS {
        uuid id PK
        uuid paciente_id FK
        uuid consulta_id FK
        uuid plan_id FK
        tipo_archivo_clinico tipo
        varchar titulo
        text ruta_almacenamiento
        varchar mime_type
        bigint tamano_bytes
    }
```

---

## Módulos y Descripción de Tablas

### 1. Personal y Pacientes
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `personal` | Odontólogos, especialistas, asistentes y recepcionistas. | `email` y `cedula_profesional` únicos. |
| `pacientes` | Datos demográficos, contacto de emergencia y seguro dental. | `numero_expediente` único; borrado lógico con `eliminado_en` para conservar trazabilidad legal del expediente. |

### 2. Historial Clínico y Evolución
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `historiales_clinicos` | Ficha clínica base (anamnesis 1:1 por paciente) con banderas de riesgo (`es_diabetico`, `es_hipertenso`, `esta_embarazada`, `tiene_problemas_coagulacion`) y `alerta_medica`. | Relación 1:1 (`paciente_id UNIQUE`). |
| `alergias_paciente` | Alergias a medicamentos, anestesia, látex y materiales dentales con nivel de severidad. | Índice parcial para consultar alergias `activa = TRUE` en milisegundos. |
| `consultas_evolucion` | Notas clínicas cronológicas de cada atención: signos vitales (`JSONB`), exploración, diagnóstico (con código CIE-10 opcional), procedimiento y piezas dentales (notación FDI). | Vinculación opcional 1:1 con `citas` (`cita_id UNIQUE`) para soportar consultas de urgencia sin cita previa. |

### 3. Citas
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `citas` | Agenda de citas con control de estados (`programada`, `confirmada`, `en_sala`, `en_atencion`, `completada`, `cancelada`, `no_asistio`). | Restricción `EXCLUDE USING gist` (`excl_citas_solapadas_odontologo`) que impide doble reserva para un mismo odontólogo en horarios superpuestos (ignorando citas canceladas o inasistencias). |

### 4. Planes de Tratamiento, Presupuestos, Pagos y Catálogos
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `catalogo_tratamientos` | Lista maestra de procedimientos y precios base. | Permite actualizar tarifas sin alterar presupuestos pasados. |
| `catalogo_consultorios` | Consultorios, cubículos y sillones dentales disponibles para agendar citas. | `codigo` y `nombre` únicos; estado `activo` administrable desde la sección Catálogos. |
| `catalogo_medicamentos` | Medicamentos frecuentes con presentación y posología sugerida (dosis, frecuencia, duración, vía). | Agiliza la emisión de recetas médicas autocompletando los campos. |
| `catalogo_tipos_archivo` | Tipos configurables de archivos clínicos (radiografías, tomografías, fotos, consentimientos o tipos personalizados). | Referenciado por `archivos_clinicos.tipo` (`ON UPDATE CASCADE ON DELETE RESTRICT`). |
| `planes_tratamiento` | Agrupa los procedimientos recomendados para resolver el diagnóstico de un paciente. | Controla el ciclo de vida del plan (`borrador` a `completado`). |
| `plan_tratamiento_items` | Procedimientos individuales del plan, con pieza dental opcional (FDI), snapshot de `precio_unitario`, descuento y `subtotal` calculado automáticamente (`GENERATED ALWAYS AS ... STORED`). | Se enlaza opcionalmente a `consultas_evolucion` cuando se realiza. |
| `presupuestos` | Cotizaciones formales asociadas a un plan con fecha de vigencia, descuentos, impuestos y `total` autocalculado. | Permite manejar múltiples versiones o renovaciones de presupuesto sobre un mismo plan. |
| `pagos` | Abonos y pagos totales con método de pago, folio de recibo y referencia bancaria. | `monto > 0`; soporta pagos parciales acumulados sobre un mismo presupuesto. |

### 5. Recetas Médicas y Archivos Clínicos Adjuntos
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `recetas_medicas` | Encabezado de la prescripción vinculada a paciente, odontólogo y consulta. | Folio único y vigencia en días. |
| `receta_medicamentos` | Posología detallada (medicamento, presentación, dosis, frecuencia, duración y vía). | `ON DELETE CASCADE` respecto a `recetas_medicas`. |
| `archivos_clinicos` | Metadatos de radiografías, tomografías CBCT, fotografías intra/extraorales y consentimientos firmados. | Guarda `ruta_almacenamiento` (S3/GCS/local) y `checksum_sha256` en lugar de blobs pesados en la base de datos. |

### 6. Autenticación Multi-Odontólogo, Sesiones y Auditoría
| Tabla | Propósito | Reglas clave |
|---|---|---|
| `usuarios_sistema` | Credenciales de acceso (1:1 con `personal`) usando hash **BCrypt** (`password_hash`). | Soporta bloqueo temporal (`bloqueado_hasta`) tras 5 intentos fallidos (`intentos_fallidos`) y registro de `ultimo_acceso`. |
| `sesiones_refresh_token` | Sesiones activas para renovación y revocación de tokens JWT. | Guarda únicamente el hash SHA-256 (`token_hash`) del refresh token, con IP, `user_agent`, expiración y bandera `revocado`. |
| `auditoria_accesos` | Bitácora de seguridad clínica (`LOGIN_EXITOSO`, `LOGIN_FALLIDO`, `CUENTA_BLOQUEADA`, `LOGOUT`, `REFRESH_TOKEN`, `CAMBIO_PASSWORD`, `USUARIO_CREADO`). | Conserva trazabilidad histórica aunque se modifique o desactive una cuenta. |

---

## Decisiones de Diseño Destacadas

1. **Identificadores UUID (`gen_random_uuid()`):** Evitan exponer secuencias predecibles en APIs y facilitan futuras sincronizaciones o migraciones. Se complementan con folios legibles (`EXP-2026-0001`, `PRES-2026-0001`, `PAG-2026-0001`) para la operación diaria.
2. **Integridad histórica (Snapshots y `ON DELETE RESTRICT`):** Ningún paciente, consulta, presupuesto o pago se borra físicamente en cascada; además, `plan_tratamiento_items.precio_unitario` guarda una copia del precio al momento de crear el plan para que cambios en `catalogo_tratamientos` no alteren cuentas anteriores.
3. **Prevención de solapamiento de citas a nivel de base de datos:** Gracias a la extensión `btree_gist` y `tstzrange`, PostgreSQL garantiza atómicamente que dos citas activas del mismo odontólogo nunca se traslapen, incluso bajo concurrencia.
4. **Vistas listas para aplicación:**
   - `v_agenda_citas`: agenda con nombres completos y duración calculada en minutos.
   - `v_resumen_financiero_presupuestos`: calcula automáticamente `total_pagado`, `saldo_pendiente` y `porcentaje_pagado`.
   - `v_resumen_clinico_pacientes`: ficha de alertas rápidas (diabetes, hipertensión, embarazo, alergias activas y última consulta).

---

## Consultas de Ejemplo

### Agenda del día con alertas médicas
```sql
SELECT
    v.fecha_hora_inicio,
    v.duracion_minutos,
    v.estado,
    v.paciente_nombre,
    v.odontologo_nombre,
    v.motivo,
    rc.alerta_medica,
    rc.alergias_activas
FROM v_agenda_citas v
JOIN v_resumen_clinico_pacientes rc ON rc.paciente_id = v.paciente_id
WHERE v.fecha_hora_inicio::DATE = DATE '2026-11-26'
ORDER BY v.fecha_hora_inicio;
```

### Presupuestos con saldo pendiente
```sql
SELECT
    presupuesto_folio,
    paciente_nombre,
    plan_nombre,
    total_presupuestado,
    total_pagado,
    saldo_pendiente,
    porcentaje_pagado
FROM v_resumen_financiero_presupuestos
WHERE saldo_pendiente > 0
ORDER BY saldo_pendiente DESC;
```

### Expediente completo de un paciente (consultas, recetas y archivos)
```sql
SELECT
    ce.fecha_consulta,
    ce.diagnostico,
    ce.procedimiento_realizado,
    ce.piezas_dentales,
    o.nombre || ' ' || o.apellidos AS odontologo
FROM consultas_evolucion ce
JOIN pacientes p ON p.id = ce.paciente_id
JOIN personal o ON o.id = ce.odontologo_id
WHERE p.numero_expediente = 'EXP-2026-0002'
ORDER BY ce.fecha_consulta DESC;
```
