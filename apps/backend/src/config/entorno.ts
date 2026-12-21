import { z } from "zod";

/**
 * Configuración leída SOLO de variables de entorno. Nunca poner valores secretos aquí.
 */
const esquema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  PUERTO: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().url(),
  // En serverless (Vercel) conviene un pool pequeño por instancia y una URL con pooler.
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  SCORING_MODO: z.enum(["sombra", "activo"]).default("sombra"),
  BANCO_SOCIO_MODO: z.enum(["simulado", "real"]).default("simulado"),
  KYC_PROVEEDOR: z.enum(["simulado"]).default("simulado"),
  PANEL_TOKEN: z.string().min(16, "PANEL_TOKEN debe tener al menos 16 caracteres"),
  // Clave HMAC para códigos OTP y tokens de sesión (p. ej. `openssl rand -hex 32`).
  OTP_SECRETO: z.string().min(32, "OTP_SECRETO debe tener al menos 32 caracteres"),
  SMS_PROVEEDOR: z.enum(["simulado"]).default("simulado"),
  // Código fijo para teléfonos de prueba cuando el SMS es simulado fuera de desarrollo.
  OTP_CODIGO_PRUEBA: z.string().regex(/^\d{6}$/, "OTP_CODIGO_PRUEBA debe tener 6 dígitos").optional(),
  SESION_HORAS: z.coerce.number().int().min(1).max(24 * 30).default(24),
});

export type Entorno = z.infer<typeof esquema>;

export function cargarEntorno(fuente: NodeJS.ProcessEnv = process.env): Entorno {
  const entorno = esquema.parse(fuente);
  // Barreras de la fase de validación (ver CLAUDE.md).
  if (entorno.BANCO_SOCIO_MODO === "real") {
    throw new Error("La integración real con el banco socio no está habilitada en esta fase.");
  }
  if (entorno.SCORING_MODO === "activo" && entorno.NODE_ENV === "production") {
    throw new Error("El scoring en modo activo en producción requiere aprobación de FEDE.");
  }
  const esDesarrollo = entorno.NODE_ENV === "development" || entorno.NODE_ENV === "test";
  if (!esDesarrollo && entorno.SMS_PROVEEDOR === "simulado" && !entorno.OTP_CODIGO_PRUEBA) {
    throw new Error("Con SMS simulado fuera de desarrollo se requiere OTP_CODIGO_PRUEBA.");
  }
  return entorno;
}
