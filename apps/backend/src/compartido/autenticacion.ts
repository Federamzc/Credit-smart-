import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Entorno } from "../config/entorno.ts";
import { ErrorNegocio } from "./errores.ts";

/**
 * PROVISIONAL (solo desarrollo): el cliente se identifica con el encabezado `x-cliente-id`.
 * Pendiente (backend): autenticación real con OTP por SMS + sesión/JWT de corta duración.
 * Bloqueado fuera de development/test para que no llegue a ningún entorno compartido.
 */
export function idClienteDesdeSolicitud(req: FastifyRequest, entorno: Entorno): string {
  if (entorno.NODE_ENV !== "development" && entorno.NODE_ENV !== "test") {
    throw new ErrorNegocio(
      "autenticacion_no_disponible",
      "El acceso de clientes aún no está habilitado en este entorno (falta la autenticación con OTP).",
      503,
    );
  }
  const id = req.headers["x-cliente-id"];
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw Object.assign(new Error("No autenticado"), { statusCode: 401 });
  }
  return id;
}

/**
 * Panel interno: HTTP Basic con PANEL_TOKEN como contraseña (solo desarrollo).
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
