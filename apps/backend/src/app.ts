import Fastify from "fastify";
import { ZodError } from "zod";
import { ErrorNegocio } from "./compartido/errores.ts";
import type { Contexto } from "./contexto.ts";
import { rutasAutenticacion } from "./modulos/autenticacion/rutas.ts";
import { rutasCuentasYMandatos } from "./modulos/cobros/rutas.ts";
import { rutasKyc } from "./modulos/kyc/rutas.ts";
import { rutasPanel } from "./modulos/panel/rutas.ts";
import { rutasRegistro } from "./modulos/registro/rutas.ts";
import { rutasSolicitudes } from "./modulos/solicitudes/rutas.ts";

export function construirApp(ctx: Contexto) {
  const app = Fastify({
    logger: {
      level: ctx.entorno.NODE_ENV === "test" ? "silent" : "info",
      // Nunca registrar datos personales en logs.
      redact: ["req.headers.authorization", "req.body"],
    },
  });

  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: "datos_invalidos", detalles: error.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message })) });
    }
    if (error instanceof ErrorNegocio) {
      return reply.code(error.estadoHttp).send({ error: error.codigo, mensaje: error.message });
    }
    const codigo = (error as { statusCode?: number }).statusCode ?? 500;
    if (codigo >= 500) app.log.error(error);
    return reply.code(codigo).send({ error: codigo >= 500 ? "error_interno" : (error as Error).message });
  });

  app.get("/salud", async () => ({ ok: true, scoring: ctx.entorno.SCORING_MODO, banco: ctx.entorno.BANCO_SOCIO_MODO }));

  rutasAutenticacion(app, ctx);
  rutasRegistro(app, ctx);
  rutasKyc(app, ctx);
  rutasSolicitudes(app, ctx);
  rutasCuentasYMandatos(app, ctx);
  rutasPanel(app, ctx);

  return app;
}
