import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { ErrorNegocio, NoEncontrado } from "../../compartido/errores.ts";
import { enTransaccion } from "../../db/cliente.ts";
import type { Contexto } from "../../contexto.ts";

/**
 * Cobro de una cuota por débito directo contra el mandato activo del cliente.
 * Pendiente (backend): proceso programado que cobra cuotas vencidas y reintentos según política.
 */
export async function cobrarCuotaPorDebito(ctx: Contexto, cuotaId: string, intento = 1) {
  const { rows } = await ctx.db.query(
    `SELECT q.id, q.credito_id, (q.principal_centimos + q.interes_centimos - q.pagado_centimos)::text AS saldo,
            m.id AS mandato_id, m.referencia_banco AS ref_mandato
       FROM cuotas q
       JOIN creditos cr ON cr.id = q.credito_id
       LEFT JOIN mandatos_debito m ON m.cliente_id = cr.cliente_id AND m.estado = 'activo'
      WHERE q.id = $1
      ORDER BY m.creado_en DESC LIMIT 1`,
    [cuotaId],
  );
  const q = rows[0];
  if (!q) throw new NoEncontrado("Cuota");
  if (!q.mandato_id) throw new ErrorNegocio("sin_mandato", "El cliente no tiene mandato de débito activo");
  const saldo = BigInt(q.saldo);
  if (saldo <= 0n) throw new ErrorNegocio("cuota_pagada", "La cuota no tiene saldo pendiente");

  const clave = `cobro:${cuotaId}:${intento}`;
  await ctx.db.query(
    `INSERT INTO cobros (credito_id, cuota_id, canal, mandato_id, monto_centimos, clave_idempotencia)
     VALUES ($1, $2, 'debito_directo', $3, $4, $5) ON CONFLICT (clave_idempotencia) DO NOTHING`,
    [q.credito_id, cuotaId, q.mandato_id, saldo.toString(), clave],
  );
  const r = await ctx.banco.ejecutarDebitoDirecto({
    claveIdempotencia: clave, referenciaMandato: q.ref_mandato, montoCentimos: saldo, descripcion: "Pago de cuota",
  });
  await enTransaccion(ctx.db, async (tx) => {
    await tx.query(
      "UPDATE cobros SET estado = $2, referencia_banco = $3, detalle_error = $4, actualizado_en = now() WHERE clave_idempotencia = $1",
      [clave, r.estado, r.referenciaBanco, r.detalleError ?? null],
    );
    if (r.estado === "exitosa") await aplicarPago(tx, cuotaId, saldo);
    await registrarAuditoria(tx, {
      actorTipo: "sistema", accion: "cobro_debito", entidad: "cuota", entidadId: cuotaId, datos: { estado: r.estado },
    });
  });
  return r;
}

type Tx = Parameters<Parameters<typeof enTransaccion>[1]>[0];

export async function aplicarPago(tx: Tx, cuotaId: string, monto: bigint) {
  await tx.query(
    `UPDATE cuotas SET pagado_centimos = pagado_centimos + $2,
            estado = CASE WHEN pagado_centimos + $2 >= principal_centimos + interes_centimos THEN 'pagada'::estado_cuota
                          ELSE 'parcial'::estado_cuota END
      WHERE id = $1`,
    [cuotaId, monto.toString()],
  );
  // Si todas las cuotas están pagadas, el crédito queda pagado.
  await tx.query(
    `UPDATE creditos SET estado = 'pagado'
      WHERE id = (SELECT credito_id FROM cuotas WHERE id = $1)
        AND NOT EXISTS (SELECT 1 FROM cuotas WHERE credito_id = creditos.id AND estado <> 'pagada')`,
    [cuotaId],
  );
}
