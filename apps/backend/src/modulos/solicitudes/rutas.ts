import { colonesACentimos, esquemaSolicitud } from "@credito/compartido";
import type { FastifyInstance } from "fastify";
import { registrarAuditoria } from "../../compartido/auditoria.ts";
import { idClienteDesdeSolicitud } from "../../compartido/autenticacion.ts";
import { ErrorNegocio, NoEncontrado } from "../../compartido/errores.ts";
import { enTransaccion } from "../../db/cliente.ts";
import type { Contexto } from "../../contexto.ts";
import { TASA_ANUAL_PB_PROVISIONAL } from "../desembolsos/cronograma.ts";
import { evaluarSolicitud } from "../scoring/evaluador.ts";
import type { ContextoEvaluacion } from "../scoring/politica.ts";
import { consentimientoVigente } from "../registro/rutas.ts";

const ESTADO_POR_DECISION = { aprobar: "aprobada", rechazar: "rechazada", revision_manual: "revision_manual" } as const;

async function construirContexto(ctx: Contexto, clienteId: string, monto: bigint, plazoDias: number): Promise<ContextoEvaluacion> {
  const { rows } = await ctx.db.query(
    `SELECT
       date_part('year', age(c.fecha_nacimiento))::int AS edad,
       (now()::date - c.creado_en::date) AS antiguedad,
       (SELECT estado FROM verificaciones_kyc k WHERE k.cliente_id = c.id ORDER BY creado_en DESC LIMIT 1) AS kyc,
       (SELECT count(*) FROM creditos cr WHERE cr.cliente_id = c.id AND cr.estado = 'pagado')::int AS pagados,
       EXISTS (SELECT 1 FROM creditos cr WHERE cr.cliente_id = c.id AND cr.estado = 'en_mora') AS mora,
       COALESCE((SELECT max(GREATEST(0, now()::date - q.fecha_vencimiento)) FROM cuotas q
                  JOIN creditos cr ON cr.id = q.credito_id
                 WHERE cr.cliente_id = c.id AND q.estado IN ('vencida', 'parcial')), 0)::int AS atraso,
       (SELECT sistema_operativo FROM datos_dispositivo d WHERE d.cliente_id = c.id ORDER BY capturado_en DESC LIMIT 1) AS so
     FROM clientes c WHERE c.id = $1`,
    [clienteId],
  );
  const f = rows[0];
  if (!f) throw new NoEncontrado("Cliente");
  // Las señales alternativas solo cuentan si el consentimiento sigue vigente.
  const dispositivoOk = await consentimientoVigente(ctx.db, clienteId, "datos_dispositivo");
  const ubicacionOk = await consentimientoVigente(ctx.db, clienteId, "ubicacion_aproximada");
  return {
    edadAnios: f.edad,
    estadoKyc: f.kyc ?? "pendiente",
    montoCentimos: monto,
    plazoDias,
    creditosPagados: f.pagados,
    tieneMoraActiva: f.mora,
    diasMaxAtrasoHistorico: f.atraso,
    sistemaOperativo: dispositivoOk ? (f.so ?? null) : null,
    ubicacionConsentida: Boolean(ubicacionOk),
    antiguedadCuentaDias: f.antiguedad,
  };
}

export function rutasSolicitudes(app: FastifyInstance, ctx: Contexto) {
  app.post("/v1/solicitudes", async (req, reply) => {
    const clienteId = idClienteDesdeSolicitud(req, ctx.entorno);
    const d = esquemaSolicitud.parse(req.body);
    const monto = colonesACentimos(d.montoColones);

    const abiertas = await ctx.db.query(
      "SELECT 1 FROM solicitudes_credito WHERE cliente_id = $1 AND estado IN ('enviada','en_evaluacion','revision_manual','aprobada')",
      [clienteId],
    );
    if (abiertas.rowCount) throw new ErrorNegocio("solicitud_abierta", "Ya tienes una solicitud en curso");

    const contexto = await construirContexto(ctx, clienteId, monto, d.plazoDias);
    const ev = evaluarSolicitud(contexto, ctx.entorno.SCORING_MODO);
    const estado = ESTADO_POR_DECISION[ev.decisionFinal];

    const solicitudId = await enTransaccion(ctx.db, async (tx) => {
      const s = await tx.query<{ id: string }>(
        `INSERT INTO solicitudes_credito (cliente_id, monto_solicitado_centimos, plazo_dias, proposito, estado)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [clienteId, monto.toString(), d.plazoDias, d.proposito, estado],
      );
      const id = s.rows[0]!.id;
      await tx.query(
        `INSERT INTO evaluaciones_credito
           (solicitud_id, modelo_version, modo, puntaje, banda, decision_politica, decision_modelo, decision_final, variables, motivos)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          id, ev.modelo.version, ev.modo, ev.modelo.puntaje, ev.modelo.banda, ev.politica.decision, ev.modelo.decision,
          ev.decisionFinal,
          JSON.stringify({ ...contexto, montoCentimos: contexto.montoCentimos.toString(), contribuciones: ev.modelo.contribuciones }),
          JSON.stringify(ev.politica.motivos),
        ],
      );
      if (ev.decisionFinal === "aprobar") {
        await tx.query(
          `INSERT INTO creditos (solicitud_id, cliente_id, principal_centimos, tasa_anual_pb, plazo_dias) VALUES ($1, $2, $3, $4, $5)`,
          [id, clienteId, monto.toString(), TASA_ANUAL_PB_PROVISIONAL, d.plazoDias],
        );
      }
      await registrarAuditoria(tx, {
        actorTipo: "sistema", accion: "evaluacion_credito", entidad: "solicitud_credito", entidadId: id,
        datos: { modo: ev.modo, decision_final: ev.decisionFinal, decision_modelo: ev.modelo.decision, puntaje: ev.modelo.puntaje },
      });
      return id;
    });

    // Al cliente no se le expone el puntaje del modelo sombra.
    return reply.code(201).send({ solicitudId, estado });
  });

  app.get<{ Params: { id: string } }>("/v1/solicitudes/:id", async (req) => {
    const clienteId = idClienteDesdeSolicitud(req, ctx.entorno);
    const r = await ctx.db.query(
      "SELECT id, estado, monto_solicitado_centimos::text AS monto, plazo_dias, creado_en FROM solicitudes_credito WHERE id = $1 AND cliente_id = $2",
      [req.params.id, clienteId],
    );
    if (!r.rows[0]) throw new NoEncontrado("Solicitud");
    return r.rows[0];
  });
}
