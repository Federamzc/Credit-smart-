import {
  esquemaConsentimiento,
  esquemaDatosDispositivo,
  esquemaRegistro,
  esquemaUbicacion,
  normalizarIdentificacion,
  type TipoConsentimiento,
} from "@credito/compartido";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { idClienteDesdeSolicitud, sesionDesdeSolicitud } from "../../compartido/autenticacion.ts";
import { ErrorNegocio } from "../../compartido/errores.ts";
import { enTransaccion } from "../../db/cliente.ts";
import type { Contexto } from "../../contexto.ts";

export async function consentimientoVigente(
  db: Pick<pg.Pool, "query">,
  clienteId: string,
  tipo: TipoConsentimiento,
): Promise<string | null> {
  const r = await db.query<{ id: string; otorgado: boolean }>(
    "SELECT id, otorgado FROM consentimientos_vigentes_v WHERE cliente_id = $1 AND tipo = $2",
    [clienteId, tipo],
  );
  const fila = r.rows[0];
  return fila?.otorgado ? fila.id : null;
}

export function rutasRegistro(app: FastifyInstance, ctx: Contexto) {
  // Alta del cliente + consentimientos iniciales en una sola transacción.
  // Requiere una sesión de pre-registro (teléfono verificado con OTP) y el mismo teléfono.
  app.post("/v1/registro", async (req, reply) => {
    const sesion = await sesionDesdeSolicitud(req, ctx);
    if (sesion.clienteId) throw new ErrorNegocio("ya_registrado", "Este teléfono ya tiene una cuenta.", 409);
    const d = esquemaRegistro.parse(req.body);
    if (d.telefono !== sesion.telefono) {
      throw new ErrorNegocio("telefono_no_verificado", "El teléfono debe ser el mismo que verificaste.", 403);
    }
    const id = await enTransaccion(ctx.db, async (tx) => {
      const r = await tx.query<{ id: string }>(
        `INSERT INTO clientes (tipo_identificacion, identificacion, nombre, apellidos, fecha_nacimiento, telefono, correo)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [d.tipoIdentificacion, normalizarIdentificacion(d.identificacion), d.nombre, d.apellidos, d.fechaNacimiento, d.telefono, d.correo ?? null],
      );
      const clienteId = r.rows[0]!.id;
      for (const c of d.consentimientos) {
        await tx.query(
          `INSERT INTO consentimientos (cliente_id, tipo, version_documento, otorgado, ip_origen) VALUES ($1, $2, $3, $4, $5)`,
          [clienteId, c.tipo, c.versionDocumento, c.otorgado, req.ip],
        );
      }
      await tx.query("UPDATE sesiones SET cliente_id = $2 WHERE id = $1", [sesion.id, clienteId]);
      await registrarAuditoria(tx, { actorTipo: "cliente", actorId: clienteId, accion: "registro", entidad: "cliente", entidadId: clienteId });
      return clienteId;
    });
    return reply.code(201).send({ clienteId: id });
  });

  // Otorgar o revocar un consentimiento (cada cambio es una fila nueva).
  app.post("/v1/consentimientos", async (req, reply) => {
    const clienteId = await idClienteDesdeSolicitud(req, ctx);
    const c = esquemaConsentimiento.parse(req.body);
    await ctx.db.query(
      `INSERT INTO consentimientos (cliente_id, tipo, version_documento, otorgado, ip_origen) VALUES ($1, $2, $3, $4, $5)`,
      [clienteId, c.tipo, c.versionDocumento, c.otorgado, req.ip],
    );
    await registrarAuditoria(ctx.db, {
      actorTipo: "cliente", actorId: clienteId, accion: c.otorgado ? "consentimiento_otorgado" : "consentimiento_revocado",
      entidad: "consentimiento", datos: { tipo: c.tipo, version: c.versionDocumento },
    });
    return reply.code(204).send();
  });

  // Tipo de teléfono — solo con consentimiento 'datos_dispositivo' vigente.
  app.post("/v1/dispositivo", async (req, reply) => {
    const clienteId = await idClienteDesdeSolicitud(req, ctx);
    const d = esquemaDatosDispositivo.parse(req.body);
    const consentimientoId = await consentimientoVigente(ctx.db, clienteId, "datos_dispositivo");
    if (!consentimientoId) throw new ErrorNegocio("sin_consentimiento", "No hay consentimiento para datos del dispositivo", 403);
    await ctx.db.query(
      `INSERT INTO datos_dispositivo (cliente_id, consentimiento_id, sistema_operativo, version_sistema, marca, modelo)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [clienteId, consentimientoId, d.sistemaOperativo, d.versionSistema ?? null, d.marca ?? null, d.modelo ?? null],
    );
    return reply.code(204).send();
  });

  // Ubicación aproximada — solo con consentimiento 'ubicacion_aproximada' vigente.
  app.post("/v1/ubicacion", async (req, reply) => {
    const clienteId = await idClienteDesdeSolicitud(req, ctx);
    const u = esquemaUbicacion.parse(req.body);
    const consentimientoId = await consentimientoVigente(ctx.db, clienteId, "ubicacion_aproximada");
    if (!consentimientoId) throw new ErrorNegocio("sin_consentimiento", "No hay consentimiento para ubicación", 403);
    await ctx.db.query(
      `INSERT INTO ubicaciones_aproximadas (cliente_id, consentimiento_id, latitud_aprox, longitud_aprox, provincia, canton)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [clienteId, consentimientoId, u.latitud, u.longitud, u.provincia ?? null, u.canton ?? null],
    );
    return reply.code(204).send();
  });
}
