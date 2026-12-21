import { normalizarIdentificacion } from "@credito/compartido";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { idClienteDesdeSolicitud } from "../../compartido/autenticacion.ts";
import { ErrorNegocio, NoEncontrado } from "../../compartido/errores.ts";
import type { Contexto } from "../../contexto.ts";

const esquemaCuenta = z.object({
  iban: z.string().transform((v) => v.replace(/\s/g, "").toUpperCase()).pipe(z.string().regex(/^CR\d{20}$/, "IBAN inválido")),
  telefonoSinpe: z.string().regex(/^[5-8]\d{7}$/).optional(),
});

export function rutasCuentasYMandatos(app: FastifyInstance, ctx: Contexto) {
  // Cuenta para recibir el desembolso. En modo simulado se marca verificada de inmediato.
  // Pendiente (backend + banco socio): verificar titularidad de la cuenta contra la cédula.
  app.post("/v1/cuentas", async (req, reply) => {
    const clienteId = idClienteDesdeSolicitud(req, ctx.entorno);
    const d = esquemaCuenta.parse(req.body);
    const r = await ctx.db.query<{ id: string }>(
      "INSERT INTO cuentas_cliente (cliente_id, iban, telefono_sinpe, verificada) VALUES ($1, $2, $3, $4) RETURNING id",
      [clienteId, d.iban, d.telefonoSinpe ?? null, ctx.entorno.BANCO_SOCIO_MODO === "simulado"],
    );
    return reply.code(201).send({ cuentaId: r.rows[0]!.id });
  });

  // Autorización de débito directo sobre una cuenta del cliente.
  app.post<{ Body: { cuentaId: string } }>("/v1/mandatos", async (req, reply) => {
    const clienteId = idClienteDesdeSolicitud(req, ctx.entorno);
    const { cuentaId } = z.object({ cuentaId: z.string().uuid() }).parse(req.body);
    const { rows } = await ctx.db.query(
      `SELECT cc.iban, c.identificacion FROM cuentas_cliente cc JOIN clientes c ON c.id = cc.cliente_id
        WHERE cc.id = $1 AND cc.cliente_id = $2`,
      [cuentaId, clienteId],
    );
    const fila = rows[0];
    if (!fila) throw new NoEncontrado("Cuenta");
    const m = await ctx.banco.registrarMandatoDebito({
      ibanCliente: fila.iban, identificacionCliente: normalizarIdentificacion(fila.identificacion), referenciaInterna: cuentaId,
    });
    if (m.estado === "rechazado") throw new ErrorNegocio("mandato_rechazado", "El banco rechazó la autorización de débito");
    const r = await ctx.db.query<{ id: string }>(
      "INSERT INTO mandatos_debito (cliente_id, cuenta_id, estado, referencia_banco) VALUES ($1, $2, $3, $4) RETURNING id",
      [clienteId, cuentaId, m.estado, m.referenciaMandato],
    );
    await registrarAuditoria(ctx.db, {
      actorTipo: "cliente", actorId: clienteId, accion: "mandato_debito_registrado", entidad: "mandato_debito", entidadId: r.rows[0]!.id,
    });
    return reply.code(201).send({ mandatoId: r.rows[0]!.id, estado: m.estado });
  });
}
