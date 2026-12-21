import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type pg from "pg";
import { ErrorNegocio } from "../../compartido/errores.ts";
import type { Entorno } from "../../config/entorno.ts";
import { esTelefonoDePrueba, type ProveedorSms } from "./sms.ts";

export const REGLAS_OTP = {
  minutosVigencia: 5,
  maxIntentosPorCodigo: 5,
  maxCodigosPorHora: 5,
} as const;

type Ejecutor = Pick<pg.Pool, "query">;
type EntornoAuth = Pick<Entorno, "NODE_ENV" | "OTP_SECRETO" | "SMS_PROVEEDOR" | "OTP_CODIGO_PRUEBA" | "SESION_HORAS">;

export const esDesarrollo = (e: Pick<Entorno, "NODE_ENV">) => e.NODE_ENV === "development" || e.NODE_ENV === "test";

export function hmac(secreto: string, valor: string): string {
  return createHmac("sha256", secreto).update(valor).digest("hex");
}

function igualesSeguro(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Decide el código a enviar:
 * - Desarrollo/pruebas: aleatorio; se devuelve en la respuesta para poder probar sin SMS.
 * - Producción con SMS simulado: solo teléfonos de prueba y el código fijo OTP_CODIGO_PRUEBA.
 * - Producción con SMS real: aleatorio (aún no existe proveedor real).
 */
export function generarCodigo(entorno: EntornoAuth, telefono: string): string {
  if (!esDesarrollo(entorno) && entorno.SMS_PROVEEDOR === "simulado") {
    if (!esTelefonoDePrueba(telefono)) {
      throw new ErrorNegocio("telefono_no_permitido", "En este entorno solo se permiten números de prueba (8000-XXXX).", 403);
    }
    return entorno.OTP_CODIGO_PRUEBA!;
  }
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function solicitarCodigo(
  db: Ejecutor,
  sms: ProveedorSms,
  entorno: EntornoAuth,
  telefono: string,
  ip: string | null,
): Promise<{ codigoDesarrollo?: string }> {
  const recientes = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM codigos_otp WHERE telefono = $1 AND creado_en > now() - interval '1 hour'",
    [telefono],
  );
  if ((recientes.rows[0]?.n ?? 0) >= REGLAS_OTP.maxCodigosPorHora) {
    throw new ErrorNegocio("demasiados_intentos", "Pediste demasiados códigos. Intenta de nuevo en una hora.", 429);
  }
  const codigo = generarCodigo(entorno, telefono);
  await db.query(
    `INSERT INTO codigos_otp (telefono, codigo_hash, expira_en, ip_origen)
     VALUES ($1, $2, now() + make_interval(mins => $3), $4)`,
    [telefono, hmac(entorno.OTP_SECRETO, `${telefono}:${codigo}`), REGLAS_OTP.minutosVigencia, ip],
  );
  await sms.enviarCodigo(telefono, codigo);
  return esDesarrollo(entorno) ? { codigoDesarrollo: codigo } : {};
}

export async function verificarCodigo(
  db: Ejecutor,
  entorno: EntornoAuth,
  telefono: string,
  codigo: string,
): Promise<{ token: string; registrado: boolean; expiraEn: string }> {
  const { rows } = await db.query<{ id: string; codigo_hash: string; intentos: number }>(
    `SELECT id, codigo_hash, intentos FROM codigos_otp
      WHERE telefono = $1 AND usado_en IS NULL AND expira_en > now()
      ORDER BY creado_en DESC LIMIT 1`,
    [telefono],
  );
  const fila = rows[0];
  const invalido = new ErrorNegocio("codigo_invalido", "El código es incorrecto o venció.", 401);
  if (!fila || fila.intentos >= REGLAS_OTP.maxIntentosPorCodigo) throw invalido;

  if (!igualesSeguro(fila.codigo_hash, hmac(entorno.OTP_SECRETO, `${telefono}:${codigo}`))) {
    await db.query("UPDATE codigos_otp SET intentos = intentos + 1 WHERE id = $1", [fila.id]);
    throw invalido;
  }
  // Marcar como usado de forma atómica (evita doble uso con peticiones simultáneas).
  const usado = await db.query("UPDATE codigos_otp SET usado_en = now() WHERE id = $1 AND usado_en IS NULL", [fila.id]);
  if (!usado.rowCount) throw invalido;

  const cliente = await db.query<{ id: string }>("SELECT id FROM clientes WHERE telefono = $1", [telefono]);
  const clienteId = cliente.rows[0]?.id ?? null;
  const token = randomBytes(32).toString("base64url");
  const s = await db.query<{ expira_en: Date }>(
    `INSERT INTO sesiones (token_hash, telefono, cliente_id, expira_en)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4)) RETURNING expira_en`,
    [hmac(entorno.OTP_SECRETO, token), telefono, clienteId, entorno.SESION_HORAS],
  );
  return { token, registrado: clienteId !== null, expiraEn: s.rows[0]!.expira_en.toISOString() };
}

export interface Sesion {
  id: string;
  telefono: string;
  clienteId: string | null;
}

export async function buscarSesion(db: Ejecutor, secreto: string, token: string): Promise<Sesion | null> {
  const { rows } = await db.query<{ id: string; telefono: string; cliente_id: string | null }>(
    "SELECT id, telefono, cliente_id FROM sesiones WHERE token_hash = $1 AND revocada_en IS NULL AND expira_en > now()",
    [hmac(secreto, token)],
  );
  const f = rows[0];
  return f ? { id: f.id, telefono: f.telefono, clienteId: f.cliente_id } : null;
}
