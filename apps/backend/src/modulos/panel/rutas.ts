import { formatearColones } from "@credito/compartido";
import type { FastifyInstance } from "fastify";
import { protegerPanel } from "../../compartido/autenticacion.ts";
import type { Contexto } from "../../contexto.ts";
import { cobrarCuotaPorDebito } from "../cobros/servicio.ts";
import { desembolsarCredito } from "../desembolsos/servicio.ts";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Panel interno mínimo (HTML del lado del servidor, dentro del monolito).
 * Muestra solicitudes con la decisión de la política y el puntaje del modelo sombra
 * lado a lado, para medir el modelo antes de activarlo.
 */
export function rutasPanel(app: FastifyInstance, ctx: Contexto) {
  app.register(async (panel) => {
    panel.addHook("onRequest", protegerPanel(ctx.entorno));

    panel.get("/panel", async (_req, reply) => {
      const { rows } = await ctx.db.query(
        `SELECT s.id, s.estado, s.monto_solicitado_centimos::text AS monto, s.plazo_dias, s.creado_en,
                c.nombre || ' ' || c.apellidos AS cliente,
                e.decision_politica, e.decision_modelo, e.puntaje, e.banda, e.modo,
                cr.id AS credito_id, cr.fecha_desembolso
           FROM solicitudes_credito s
           JOIN clientes c ON c.id = s.cliente_id
           LEFT JOIN LATERAL (SELECT * FROM evaluaciones_credito WHERE solicitud_id = s.id ORDER BY creado_en DESC LIMIT 1) e ON true
           LEFT JOIN creditos cr ON cr.solicitud_id = s.id
          ORDER BY s.creado_en DESC LIMIT 100`,
      );
      const filas = rows
        .map(
          (r) => `<tr>
            <td>${esc(new Date(r.creado_en).toLocaleString("es-CR"))}</td>
            <td>${esc(r.cliente)}</td>
            <td>${esc(formatearColones(BigInt(r.monto)))}</td>
            <td>${esc(r.plazo_dias)} días</td>
            <td>${esc(r.estado)}</td>
            <td>${esc(r.decision_politica)}</td>
            <td>${esc(r.puntaje)} (${esc(r.banda)}) → ${esc(r.decision_modelo)} <small>[${esc(r.modo)}]</small></td>
            <td>${r.credito_id && !r.fecha_desembolso
              ? `<form method="post" action="/panel/creditos/${esc(r.credito_id)}/desembolsar"><button>Desembolsar</button></form>`
              : ""}</td>
          </tr>`,
        )
        .join("");
      return reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Panel interno — Crédito</title>
<style>body{font-family:system-ui;margin:2rem}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:.4rem;text-align:left}
.aviso{background:#fff3cd;padding:.6rem;border-radius:4px}</style></head>
<body><h1>Solicitudes de crédito</h1>
<p class="aviso">Entorno: <b>${esc(ctx.entorno.NODE_ENV)}</b> · Scoring: <b>${esc(ctx.entorno.SCORING_MODO)}</b> ·
Banco socio: <b>${esc(ctx.entorno.BANCO_SOCIO_MODO)}</b> · Solo datos sintéticos.</p>
<table><thead><tr><th>Fecha</th><th>Cliente</th><th>Monto</th><th>Plazo</th><th>Estado</th><th>Política</th><th>Modelo sombra</th><th></th></tr></thead>
<tbody>${filas || '<tr><td colspan="8">Sin solicitudes</td></tr>'}</tbody></table></body></html>`);
    });

    panel.post<{ Params: { id: string } }>("/panel/creditos/:id/desembolsar", async (req, reply) => {
      // Pendiente: actorInternoId real desde SSO.
      await desembolsarCredito(ctx, req.params.id, null);
      return reply.redirect("/panel");
    });

    panel.post<{ Params: { id: string } }>("/panel/cuotas/:id/cobrar", async (req) => {
      return cobrarCuotaPorDebito(ctx, req.params.id);
    });
  });
}
