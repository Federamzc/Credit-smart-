import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Entorno } from "../config/entorno.ts";
import type { Contexto } from "../contexto.ts";
import { buscarSesion, type Sesion } from "../modulos/autenticacion/servicio.ts";
import { ErrorNegocio } from "./errores.ts";

const noAutenticado = () => new ErrorNegocio("no_autenticado", "Inicia sesión para continuar.", 401);

/** Sesión del token `Authorization: Bearer …` obtenido con OTP (puede ser de pre-registro). */
export async function sesionDesdeSolicitud(req: FastifyRequest, ctx: Pick<Contexto, "db" | "entorno">): Promise<Sesion> {
  const [tipo, token] = (req.headers.authorization ?? "").split(" ");
  if (tipo !== "Bearer" || !token) throw noAutenticado();
  const sesion = await buscarSesion(ctx.db, ctx.entorno.OTP_SECRETO, token);
  if (!sesion) throw noAutenticado();
  return sesion;
}

/** Id del cliente autenticado. Rechaza sesiones de pre-registro (aún sin cuenta). */
export async function idClienteDesdeSolicitud(req: FastifyRequest, ctx: Pick<Contexto, "db" | "entorno">): Promise<string> {
  const s = await sesionDesdeSolicitud(req, ctx);
  if (!s.clienteId) throw new ErrorNegocio("registro_pendiente", "Completa tu registro para continuar.", 403);
  return s.clienteId;
}

/**
 * Panel interno: HTTP Basic con PANEL_TOKEN como contraseña (solo fase de validación).
 * Pendiente (backend): SSO con roles de `usuarios_internos`.
 */
export function protegerPanel(entorno: Entorno) {
  const esperado = Buffer.from(entorno.PANEL_TOKEN);
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const auth = req.headers.authorization ?? "";
    const [, b64] = auth.split(" ");
    const clave = Buffer.from(Buffer.from(b64 ?? "", "base64").toString("utf8").split(":").slice(1).join(":"));
    if (clave.length !== esperado.length || !timingSafeEqual(clave, esperado)) {
      return reply.header("WWW-Authenticate", 'Basic realm="panel"').code(401).send("No autorizado");
    }
  };
}
