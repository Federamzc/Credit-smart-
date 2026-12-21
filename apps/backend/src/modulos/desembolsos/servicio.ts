import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { ErrorNegocio, NoEncontrado } from "../../compartido/errores.ts";
import { enTransaccion } from "../../db/cliente.ts";
import type { Contexto } from "../../contexto.ts";
import { calcularCronograma } from "./cronograma.ts";

/**
 * Desembolsa un crédito aprobado vía SINPE (banco socio). Idempotente por crédito.
 */
export async function desembolsarCredito(ctx: Contexto, creditoId: string, actorInternoId: string | null) {
  const { rows } = await ctx.db.query(
    `SELECT cr.id, cr.cliente_id, cr.principal_centimos::text AS principal, cr.plazo_dias, cr.tasa_anual_pb,
            cr.fecha_desembolso, cr.solicitud_id,
            (SELECT id FROM cuentas_cliente cc WHERE cc.cliente_id = cr.cliente_id AND cc.verificada ORDER BY creado_en DESC LIMIT 1) AS cuenta_id,
            (SELECT iban FROM cuentas_cliente cc WHERE cc.cliente_id = cr.cliente_id AND cc.verificada ORDER BY creado_en DESC LIMIT 1) AS iban
       FROM creditos cr WHERE cr.id = $1`,
    [creditoId],
  );
  const cr = rows[0];
  if (!cr) throw new NoEncontrado("Crédito");
  if (cr.fecha_desembolso) throw new ErrorNegocio("ya_desembolsado", "El crédito ya fue desembolsado");
  if (!cr.cuenta_id) throw new ErrorNegocio("sin_cuenta", "El cliente no tiene cuenta verificada");

  const clave = `desembolso:${creditoId}`;
  const monto = BigInt(cr.principal);
  await ctx.db.query(
    `INSERT INTO desembolsos (credito_id, cuenta_id, monto_centimos, clave_idempotencia)
     VALUES ($1, $2, $3, $4) ON CONFLICT (clave_idempotencia) DO NOTHING`,
    [creditoId, cr.cuenta_id, monto.toString(), clave],
  );

  const resultado = await ctx.banco.enviarTransferenciaSinpe({
    claveIdempotencia: clave,
    ibanDestino: cr.iban,
    montoCentimos: monto,
    descripcion: "Desembolso de crédito",
  });

  await enTransaccion(ctx.db, async (tx) => {
    await tx.query(
      `UPDATE desembolsos SET estado = $2, referencia_banco = $3, detalle_error = $4, actualizado_en = now()
        WHERE clave_idempotencia = $1`,
      [clave, resultado.estado, resultado.referenciaBanco, resultado.detalleError ?? null],
    );
    if (resultado.estado === "exitosa") {
      const hoy = new Date();
      await tx.query("UPDATE creditos SET fecha_desembolso = $2 WHERE id = $1", [creditoId, hoy.toISOString().slice(0, 10)]);
      await tx.query("UPDATE solicitudes_credito SET estado = 'desembolsada', actualizado_en = now() WHERE id = $1", [cr.solicitud_id]);
      for (const q of calcularCronograma(monto, cr.plazo_dias, cr.tasa_anual_pb, hoy)) {
        await tx.query(
          `INSERT INTO cuotas (credito_id, numero, fecha_vencimiento, principal_centimos, interes_centimos)
           VALUES ($1, $2, $3, $4, $5)`,
          [creditoId, q.numero, q.fechaVencimiento, q.principalCentimos.toString(), q.interesCentimos.toString()],
        );
      }
    }
    await registrarAuditoria(tx, {
      actorTipo: actorInternoId ? "interno" : "sistema", actorId: actorInternoId, accion: "desembolso",
      entidad: "credito", entidadId: creditoId, datos: { estado: resultado.estado, referencia: resultado.referenciaBanco },
    });
  });
  return resultado;
}
