import type { FastifyInstance } from "fastify";
import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { idClienteDesdeSolicitud } from "../../compartido/autenticacion.ts";
import { NoEncontrado } from "../../compartido/errores.ts";
import type { Contexto } from "../../contexto.ts";

export function rutasKyc(app: FastifyInstance, ctx: Contexto) {
  app.post("/v1/kyc", async (req, reply) => {
    const clienteId = idClienteDesdeSolicitud(req, ctx.entorno);
    const r = await ctx.db.query(
      `SELECT tipo_identificacion, identificacion, nombre, apellidos, to_char(fecha_nacimiento, 'YYYY-MM-DD') AS fecha
       FROM clientes WHERE id = $1`,
      [clienteId],
    );
    const c = r.rows[0];
    if (!c) throw new NoEncontrado("Cliente");

    const resultado = await ctx.kyc.verificar({
      tipoIdentificacion: c.tipo_identificacion,
      identificacion: c.identificacion,
      nombre: c.nombre,
      apellidos: c.apellidos,
      fechaNacimiento: c.fecha,
    });
    const v = await ctx.db.query<{ id: string }>(
      `INSERT INTO verificaciones_kyc (cliente_id, proveedor, referencia_externa, estado, resultado, motivo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [clienteId, ctx.entorno.KYC_PROVEEDOR, resultado.referenciaExterna, resultado.estado, JSON.stringify(resultado.detalle), resultado.motivo ?? null],
    );
    const nuevoEstado = resultado.estado === "aprobado" ? "activo" : "kyc_pendiente";
    await ctx.db.query("UPDATE clientes SET estado = $2, actualizado_en = now() WHERE id = $1", [clienteId, nuevoEstado]);
    await registrarAuditoria(ctx.db, {
      actorTipo: "sistema", accion: "kyc_resultado", entidad: "verificacion_kyc", entidadId: v.rows[0]!.id,
      datos: { estado: resultado.estado },
    });
    return reply.send({ estado: resultado.estado });
  });
}
