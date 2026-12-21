-- Modelo de datos inicial — fase de validación.
-- Montos en céntimos de colón (BIGINT). Fechas en UTC (TIMESTAMPTZ).
-- Solo datos sintéticos en todos los entornos no productivos.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── Tipos ────────────────────────────────────────────────────────────────
CREATE TYPE estado_cliente AS ENUM ('registrado', 'kyc_pendiente', 'activo', 'bloqueado', 'cerrado');
CREATE TYPE tipo_identificacion AS ENUM ('cedula_fisica', 'dimex');
CREATE TYPE tipo_consentimiento AS ENUM (
  'terminos_condiciones', 'politica_privacidad', 'datos_dispositivo', 'ubicacion_aproximada', 'consulta_buro'
);
CREATE TYPE estado_kyc AS ENUM ('pendiente', 'aprobado', 'rechazado', 'revision_manual');
CREATE TYPE estado_solicitud AS ENUM (
  'enviada', 'en_evaluacion', 'aprobada', 'rechazada', 'revision_manual', 'desembolsada', 'cancelada'
);
CREATE TYPE modo_scoring AS ENUM ('sombra', 'activo');
CREATE TYPE decision_credito AS ENUM ('aprobar', 'rechazar', 'revision_manual');
CREATE TYPE estado_credito AS ENUM ('vigente', 'pagado', 'en_mora', 'castigado');
CREATE TYPE estado_cuota AS ENUM ('pendiente', 'pagada', 'parcial', 'vencida');
CREATE TYPE estado_operacion_banco AS ENUM ('pendiente', 'enviada', 'exitosa', 'fallida', 'revertida');
CREATE TYPE canal_cobro AS ENUM ('sinpe_movil', 'debito_directo');
CREATE TYPE estado_mandato AS ENUM ('pendiente', 'activo', 'revocado', 'rechazado');
CREATE TYPE rol_interno AS ENUM ('analista_credito', 'cumplimiento', 'operaciones', 'admin');

-- ── Clientes y consentimientos ──────────────────────────────────────────
CREATE TABLE clientes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_identificacion tipo_identificacion NOT NULL,
  identificacion      TEXT NOT NULL,
  nombre              TEXT NOT NULL,
  apellidos           TEXT NOT NULL,
  fecha_nacimiento    DATE NOT NULL,
  telefono            TEXT NOT NULL,
  correo              TEXT,
  estado              estado_cliente NOT NULL DEFAULT 'registrado',
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tipo_identificacion, identificacion),
  UNIQUE (telefono)
);

-- Cada otorgamiento o revocación es una fila nueva (historial inmutable).
CREATE TABLE consentimientos (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id        UUID NOT NULL REFERENCES clientes(id),
  tipo              tipo_consentimiento NOT NULL,
  version_documento TEXT NOT NULL,
  otorgado          BOOLEAN NOT NULL,
  canal             TEXT NOT NULL DEFAULT 'app_movil',
  ip_origen         INET,
  registrado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX consentimientos_vigentes ON consentimientos (cliente_id, tipo, registrado_en DESC);

-- Vista: último estado de cada consentimiento por cliente.
CREATE VIEW consentimientos_vigentes_v AS
SELECT DISTINCT ON (cliente_id, tipo) cliente_id, tipo, otorgado, version_documento, registrado_en, id
FROM consentimientos
ORDER BY cliente_id, tipo, registrado_en DESC;

-- Solo se inserta si existe consentimiento 'datos_dispositivo' vigente (lo valida la app y el backend).
CREATE TABLE datos_dispositivo (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id         UUID NOT NULL REFERENCES clientes(id),
  consentimiento_id  UUID NOT NULL REFERENCES consentimientos(id),
  sistema_operativo  TEXT NOT NULL CHECK (sistema_operativo IN ('android', 'ios', 'otro')),
  version_sistema    TEXT,
  marca              TEXT,
  modelo             TEXT,
  capturado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ubicación APROXIMADA: NUMERIC(5,2)/(6,2) impide guardar más de 2 decimales (~1 km).
CREATE TABLE ubicaciones_aproximadas (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id         UUID NOT NULL REFERENCES clientes(id),
  consentimiento_id  UUID NOT NULL REFERENCES consentimientos(id),
  latitud_aprox      NUMERIC(5,2) NOT NULL,
  longitud_aprox     NUMERIC(6,2) NOT NULL,
  provincia          TEXT,
  canton             TEXT,
  capturado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── KYC ──────────────────────────────────────────────────────────────────
CREATE TABLE verificaciones_kyc (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id         UUID NOT NULL REFERENCES clientes(id),
  proveedor          TEXT NOT NULL,           -- 'simulado' en esta fase
  referencia_externa TEXT,
  estado             estado_kyc NOT NULL DEFAULT 'pendiente',
  resultado          JSONB NOT NULL DEFAULT '{}',  -- sin imágenes; solo resultado del proveedor
  motivo             TEXT,
  revisado_por       UUID,
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Solicitudes y evaluación ────────────────────────────────────────────
CREATE TABLE solicitudes_credito (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id                UUID NOT NULL REFERENCES clientes(id),
  monto_solicitado_centimos BIGINT NOT NULL CHECK (monto_solicitado_centimos > 0),
  plazo_dias                INTEGER NOT NULL CHECK (plazo_dias > 0),
  proposito                 TEXT NOT NULL,
  estado                    estado_solicitud NOT NULL DEFAULT 'enviada',
  creado_en                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX solicitudes_por_estado ON solicitudes_credito (estado, creado_en);

-- Una solicitud puede tener varias evaluaciones (política + modelo sombra, re-evaluaciones).
CREATE TABLE evaluaciones_credito (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id       UUID NOT NULL REFERENCES solicitudes_credito(id),
  modelo_version     TEXT NOT NULL,
  modo               modo_scoring NOT NULL,
  puntaje            INTEGER,                 -- 300–850
  banda              TEXT,
  decision_politica  decision_credito NOT NULL,  -- la que manda en modo sombra
  decision_modelo    decision_credito,           -- solo informativa en modo sombra
  decision_final     decision_credito NOT NULL,
  variables          JSONB NOT NULL,          -- variables usadas (sin datos sensibles prohibidos)
  motivos            JSONB NOT NULL DEFAULT '[]',
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Créditos, desembolsos y cobros ──────────────────────────────────────
CREATE TABLE creditos (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id           UUID NOT NULL UNIQUE REFERENCES solicitudes_credito(id),
  cliente_id             UUID NOT NULL REFERENCES clientes(id),
  principal_centimos     BIGINT NOT NULL CHECK (principal_centimos > 0),
  tasa_anual_pb          INTEGER NOT NULL,     -- puntos básicos (3600 = 36,00 %)
  plazo_dias             INTEGER NOT NULL,
  estado                 estado_credito NOT NULL DEFAULT 'vigente',
  fecha_desembolso       DATE,
  creado_en              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cuotas (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id          UUID NOT NULL REFERENCES creditos(id),
  numero              INTEGER NOT NULL,
  fecha_vencimiento   DATE NOT NULL,
  principal_centimos  BIGINT NOT NULL,
  interes_centimos    BIGINT NOT NULL,
  pagado_centimos     BIGINT NOT NULL DEFAULT 0,
  estado              estado_cuota NOT NULL DEFAULT 'pendiente',
  UNIQUE (credito_id, numero)
);

CREATE TABLE cuentas_cliente (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id     UUID NOT NULL REFERENCES clientes(id),
  iban           TEXT NOT NULL CHECK (iban ~ '^CR[0-9]{20}$'),
  telefono_sinpe TEXT,
  verificada     BOOLEAN NOT NULL DEFAULT false,
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE desembolsos (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id          UUID NOT NULL REFERENCES creditos(id),
  cuenta_id           UUID NOT NULL REFERENCES cuentas_cliente(id),
  monto_centimos      BIGINT NOT NULL CHECK (monto_centimos > 0),
  estado              estado_operacion_banco NOT NULL DEFAULT 'pendiente',
  referencia_banco    TEXT,
  clave_idempotencia  TEXT NOT NULL UNIQUE,
  detalle_error       TEXT,
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mandatos_debito (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id         UUID NOT NULL REFERENCES clientes(id),
  cuenta_id          UUID NOT NULL REFERENCES cuentas_cliente(id),
  estado             estado_mandato NOT NULL DEFAULT 'pendiente',
  referencia_banco   TEXT,
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now(),
  revocado_en        TIMESTAMPTZ
);

CREATE TABLE cobros (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id          UUID NOT NULL REFERENCES creditos(id),
  cuota_id            UUID REFERENCES cuotas(id),
  canal               canal_cobro NOT NULL,
  mandato_id          UUID REFERENCES mandatos_debito(id),
  monto_centimos      BIGINT NOT NULL CHECK (monto_centimos > 0),
  estado              estado_operacion_banco NOT NULL DEFAULT 'pendiente',
  referencia_banco    TEXT,
  clave_idempotencia  TEXT NOT NULL UNIQUE,
  detalle_error       TEXT,
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (canal <> 'debito_directo' OR mandato_id IS NOT NULL)
);

-- ── Panel interno y auditoría ───────────────────────────────────────────
CREATE TABLE usuarios_internos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correo     TEXT NOT NULL UNIQUE,
  nombre     TEXT NOT NULL,
  rol        rol_interno NOT NULL,
  activo     BOOLEAN NOT NULL DEFAULT true,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Solo inserción. Ningún proceso debe hacer UPDATE/DELETE aquí.
CREATE TABLE eventos_auditoria (
  id          BIGSERIAL PRIMARY KEY,
  actor_tipo  TEXT NOT NULL CHECK (actor_tipo IN ('cliente', 'interno', 'sistema')),
  actor_id    UUID,
  accion      TEXT NOT NULL,
  entidad     TEXT NOT NULL,
  entidad_id  UUID,
  datos       JSONB NOT NULL DEFAULT '{}',
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_por_entidad ON eventos_auditoria (entidad, entidad_id, creado_en);
