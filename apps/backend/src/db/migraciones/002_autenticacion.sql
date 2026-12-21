-- Autenticación de clientes con código de un solo uso (OTP) por SMS y sesiones.
-- Nunca se guardan códigos ni tokens en claro: solo su HMAC-SHA256 (clave OTP_SECRETO).

CREATE TABLE codigos_otp (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  telefono     TEXT NOT NULL,
  codigo_hash  TEXT NOT NULL,
  intentos     INTEGER NOT NULL DEFAULT 0,
  expira_en    TIMESTAMPTZ NOT NULL,
  usado_en     TIMESTAMPTZ,
  ip_origen    INET,
  creado_en    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX codigos_otp_por_telefono ON codigos_otp (telefono, creado_en DESC);

-- Una sesión sin cliente_id es de "pre-registro": el teléfono ya se verificó, pero la persona
-- aún no tiene cuenta. Solo sirve para POST /v1/registro, que la vincula al cliente creado.
CREATE TABLE sesiones (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   TEXT NOT NULL UNIQUE,
  telefono     TEXT NOT NULL,
  cliente_id   UUID REFERENCES clientes(id),
  expira_en    TIMESTAMPTZ NOT NULL,
  revocada_en  TIMESTAMPTZ,
  creado_en    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sesiones_por_cliente ON sesiones (cliente_id);
