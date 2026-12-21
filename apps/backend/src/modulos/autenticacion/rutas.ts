import { normalizarTelefonoCR } from "@credito/compartido";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { sesionDesdeSolicitud } from "../../compartido/autenticacion.ts";
import type { Contexto } from "../../contexto.ts";
import { solicitarCodigo, verificarCodigo } from "./servicio.ts";

const telefono = z.string().transform((v, ctx) => {
  const n = normalizarTelefonoCR(v);
  if (!n) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Teléfono inválido" });
  return n ?? "";
});

export function rutasAutenticacion(app: FastifyInstance, ctx: Contexto) {
  app.post("/v1/auth/codigo", async (req, reply) => {
    const d = z.object({ telefono }).parse(req.body);
    const r = await solicitarCodigo(ctx.db, ctx.sms, ctx.entorno, d.telefono, req.ip);
    return reply.code(202).send({ enviado: true, ...r });
  });

  app.post("/v1/auth/verificar", async (req) => {
    const d = z.object({ telefono, codigo: z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos") }).parse(req.body);
    const r = await verificarCodigo(ctx.db, ctx.entorno, d.telefono, d.codigo);
    await registrarAuditoria(ctx.db, {
      actorTipo: "cliente", accion: "inicio_sesion", entidad: "sesion", datos: { registrado: r.registrado },
    });
    return r;
  });

  app.post("/v1/auth/salir", async (req, reply) => {
    const s = await sesionDesdeSolicitud(req, ctx);
    await ctx.db.query("UPDATE sesiones SET revocada_en = now() WHERE id = $1", [s.id]);
    return reply.code(204).send();
  });
}
